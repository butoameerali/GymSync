import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { findAccountById } from '../utils/accountResolver.js';
import PaymentConfig from '../models/PaymentConfig.js';
import Gym from '../models/Gym.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import Stripe from 'stripe';
import { validateAndApplyCoupon } from './couponController.js';
const getStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('Stripe is not configured on this server.');
  return new Stripe(secretKey);
};

const getDefaultConfigs = () => {
  const accountNumber = process.env.PAYMENT_ACCOUNT_NUMBER;
  if (!accountNumber) {
    console.warn('[PaymentConfig] PAYMENT_ACCOUNT_NUMBER env var is not set. Manual payment methods will show without an account number until configured via Admin > Payment Config.');
  }
  return [
    {
      method: 'Easypaisa',
      accountNumber: accountNumber || '',
      bankDetails: 'Easypaisa Account - GymSync Payments',
      notes: 'Send proof screenshot after transfer. Admin approval is required.'
    },
    {
      method: 'JazzCash',
      accountNumber: accountNumber || '',
      bankDetails: 'JazzCash Account - GymSync Payments',
      notes: 'Send proof screenshot after transfer. Admin approval is required.'
    },
    {
      method: 'PlatformFee',
      accountNumber: 'PLATFORM_ANNUAL_FEE',
      bankDetails: 'GymSync Annual Partner Listing Fee',
      notes: 'Annual partner fee charged to gym owners after verification to go online.',
      amount: 20
    }
  ];
};

export const createPaymentIntent = async (req, res) => {
  try {
    const { amount, currency = 'usd', email, cardholderName } = req.body;
    const stripe = getStripe();
    
    // Stripe expects amount in lowest denomination (e.g., cents/paisa)
    const intentParams = {
      amount: Math.round(amount * 100),
      currency: currency,
      payment_method_types: ['card'],
    };

    if (email && email.trim()) {
      intentParams.receipt_email = email.trim();
    }
    if (cardholderName && cardholderName.trim()) {
      intentParams.metadata = { cardholderName: cardholderName.trim() };
    }

    const paymentIntent = await stripe.paymentIntents.create(intentParams);
    
    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error('Stripe error:', error);
    res.status(500).json({ message: 'Failed to process payment gateway transaction' });
  }
};

export const createPayment = async (req, res) => {
  try {
    const {
      paymentId,
      gymName,
      paymentType = 'GymMembership',
      paymentMethod,
      amount,
      commission15Percent,
      screenshotUrl = '',
      transactionRef = '',
      methodDetails = '',
      startNextMonth = false,
      membershipType = 'Monthly',
      joiningDate = null,
      customerEmail = '',
      customerPhone = '',
      cardholderName = ''
    } = req.body;

    if (!req.user || !req.user._id) {
      return res.status(401).json({ message: 'Authentication required for payment transactions' });
    }

    const userId = req.user._id;
    const userName = req.user.name;
    const numericAmount = Number(amount);
    if (!paymentId || !userName || !paymentMethod || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Missing required payment fields' });
    }
    if (!['Stripe', 'Easypaisa', 'JazzCash', 'Card', 'Cash', 'BankTransfer', 'Online'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Unsupported payment method' });
    }

    const trackingCode = `GS-GYM-${Math.floor(100000 + Math.random() * 900000)}`;
    let status = 'PendingApproval';
    if (paymentMethod === 'Cash') {
      status = 'PendingCash';
    } else if (paymentMethod === 'Card') {
      status = 'Completed';
    }
    let finalAmount = numericAmount;

    let effectiveTransactionRef = (transactionRef || '').trim();
    if (!effectiveTransactionRef && screenshotUrl && !screenshotUrl.startsWith('http://') && !screenshotUrl.startsWith('https://') && !screenshotUrl.startsWith('data:')) {
      effectiveTransactionRef = screenshotUrl.trim();
    }
    if (!effectiveTransactionRef && paymentMethod === 'Cash') {
      effectiveTransactionRef = trackingCode;
    }

    if (paymentMethod === 'Stripe') {
      const stripeSecret = process.env.STRIPE_SECRET_KEY;
      const intentId = effectiveTransactionRef || paymentId;
      const isTestBypass = process.env.NODE_ENV !== 'production' && process.env.ALLOW_TEST_PAYMENT_BYPASS === 'true';

      // Issue 5: Replay check
      if (intentId) {
        const existingPayment = await Payment.findOne({
          $or: [
            { transactionRef: intentId },
            { paymentId: intentId }
          ],
          status: 'Completed'
        });
        if (existingPayment) {
          return res.status(409).json({ message: 'This PaymentIntent has already been used for a completed payment.' });
        }
      }

      if (isTestBypass && intentId && intentId.startsWith('pi_')) {
        // Fallback only for automated test suite environments where ALLOW_TEST_PAYMENT_BYPASS is explicitly set
        status = 'Completed';
      } else if (stripeSecret && intentId && intentId.startsWith('pi_')) {
        try {
          const stripe = new Stripe(stripeSecret);
          const intent = await stripe.paymentIntents.retrieve(intentId);

          if (!intent || intent.status !== 'succeeded') {
            return res.status(400).json({ message: `Stripe payment verification failed. PaymentIntent status: ${intent?.status}` });
          }

          // Issue 3: Amount and currency verification
          const expectedCents = Math.round(numericAmount * 100);
          if (intent.amount !== expectedCents) {
            return res.status(400).json({ message: `Stripe payment amount ($${(intent.amount / 100).toFixed(2)}) does not match requested amount ($${numericAmount.toFixed(2)})` });
          }

          const expectedCurrency = (req.body.currency || 'usd').toLowerCase();
          if ((intent.currency || 'usd').toLowerCase() !== expectedCurrency) {
            return res.status(400).json({ message: `Stripe payment currency (${intent.currency}) does not match expected currency (${expectedCurrency})` });
          }

          finalAmount = intent.amount / 100;
          status = 'Completed';
        } catch (sErr) {
          console.error('Stripe verification error:', sErr.message);
          return res.status(400).json({ message: 'Stripe transaction verification failed. Please check payment details or try again.' });
        }
      } else if (!stripeSecret) {
        return res.status(500).json({ message: 'Payment processing is not configured on this server.' });
      } else {
        return res.status(400).json({ message: 'Valid Stripe transaction reference (pi_...) is required.' });
      }
    }

    // Apply Coupon if provided
    let appliedCoupon = null;
    const couponCode = req.body.couponCode;
    if (couponCode && gymName) {
      const gym = await Gym.findOne({ name: gymName });
      if (gym) {
        try {
          const user = await User.findById(userId);
          const isNewMember = !user.subscribedGymName;
          appliedCoupon = await validateAndApplyCoupon(couponCode, gym._id, userId, isNewMember);
        } catch (e) {
          console.warn(`Failed to apply coupon ${couponCode}: ${e.message}`);
          // Don't fail the payment, just ignore the coupon or maybe we should fail? 
          // Task description: "Server-side validateAndApplyCoupon() utility with gym-scope, expiry, usage-limit, audience, and race-condition-safe $inc after confirmed payment."
          // But since payment is already processed by Stripe at this point, failing now would mean they paid but didn't get the membership. 
          // Wait, the client already discounted the Stripe amount. We need to validate the amount matched Stripe.
          // The `numericAmount` is the amount sent from client (discounted). So if coupon fails now, Stripe amount and numericAmount match, but coupon is invalid. That's a scam!
          // We should ideally throw an error, but they already paid Stripe. Let's throw anyway so it can be refunded manually or handled.
          throw new Error(`Coupon validation failed during checkout: ${e.message}`);
        }
      }
    }

    let resolvedGymId = req.body.gymId || null;
    if (!resolvedGymId && gymName) {
      try {
        const foundGym = await Gym.findOne({ name: gymName });
        if (foundGym) resolvedGymId = foundGym._id;
      } catch {}
    }

    const startDate = joiningDate ? new Date(joiningDate) : new Date();
    const expiryDate = new Date(startDate);
    expiryDate.setMonth(expiryDate.getMonth() + (membershipType === 'Yearly' ? 12 : 1));

    const payment = await Payment.create({
      paymentId,
      userId,
      trackingCode,
      userName,
      customerEmail,
      customerPhone,
      cardholderName,
      gymId: resolvedGymId,
      gymName: gymName || 'GymSync Platform',
      paymentType,
      paymentMethod,
      amount: finalAmount,
      commission15Percent: finalAmount * 0.15,
      status,
      screenshotUrl,
      transactionRef: effectiveTransactionRef || undefined,
      methodDetails,
      startNextMonth: Boolean(startNextMonth),
      membershipType: membershipType === 'Yearly' ? 'Yearly' : 'Monthly',
      joiningDate: startDate,
      membershipExpiresAt: expiryDate
    });

    // If this is a completed gym registration via Stripe, ensure the gym record is created/approved
    if (status === 'Completed' && paymentType === 'GymRegistration') {
      try {
        let gym = await Gym.findOne({ name: gymName });
        if (gym) {
          gym.approvalStatus = 'Approved';
          await gym.save();
        } else {
          await Gym.create({
            name: gymName,
            ownerName: userName,
            ownerEmail: methodDetails || '',
            approvalStatus: 'Approved',
            monthlyFee: numericAmount
          });
        }
      } catch (e) {
        console.error('Error auto-approving/creating gym after payment:', e.message);
      }
    }

    if (status === 'Completed' && paymentType === 'GymMembership') {
      const user = await User.findOne({ name: userName });
      if (user) {
        const isFuture = startDate > new Date();
        if (isFuture) {
          user.futureSubscribedGymName = gymName;
          user.futureSubscriptionDate = startDate;
        } else {
          user.futureSubscribedGymName = null;
          user.futureSubscriptionDate = null;
        }
        user.isSubscribed = true;
        user.subscribedGymName = gymName;
        user.gymMembershipType = payment.membershipType;
        user.gymJoiningDate = startDate;
        user.gymMembershipExpiresAt = expiryDate;
        await user.save();
      }
    }

    // Notify gym owner if a membership payment or cash pass was created
    if (paymentType === 'GymMembership') {
      try {
        const targetGym = await Gym.findOne({ $or: [{ _id: resolvedGymId }, { name: gymName }] });
        if (targetGym && targetGym.owner) {
          const isCash = paymentMethod === 'Cash';
          const isCard = status === 'Completed';
          await Notification.create({
            userId: String(targetGym.owner),
            recipientId: targetGym.owner,
            senderId: userId,
            sender: userName,
            type: 'system',
            title: isCash 
              ? 'New Cash Pass Reserved 🎟️' 
              : isCard 
              ? 'New Member Joined (Paid) 🟢' 
              : 'New Member Payment Awaiting TID Check 💳',
            message: isCash
              ? `${userName} booked a ${payment.membershipType} pass starting ${startDate.toLocaleDateString()}. Amount to collect at reception: Rs. ${finalAmount}. Pass: ${trackingCode}`
              : isCard
              ? `${userName} paid Rs. ${finalAmount} via Card for ${payment.membershipType} pass. Membership active!`
              : `${userName} submitted an online payment (TID: ${effectiveTransactionRef || 'N/A'}) of Rs. ${finalAmount} for ${payment.membershipType} pass. Please verify TID.`,
            link: '/owner-dashboard?tab=members',
            isRead: false
          });
        }
      } catch (nErr) {
        console.warn('Failed to notify owner of payment:', nErr.message);
      }
    }

    if (paymentMethod === 'Stripe' && paymentType === 'PlatformSubscription') {
      await User.findOneAndUpdate(
        { name: userName },
        { isSubscribed: true, subscriptionPlan: 'Pro' },
        { new: true }
      );
    }

    return res.status(201).json(payment);
  } catch (error) {
    console.error('createPayment error:', error.message);
    return res.status(500).json({ message: 'Unable to create payment' });
  }
};

export const getPaymentConfigs = async (req, res) => {
  try {
    let configs = await PaymentConfig.find({});
    if (configs.length === 0) {
      configs = await PaymentConfig.insertMany(getDefaultConfigs());
    } else {
      const hasPlatformFee = configs.some(c => c.method === 'PlatformFee');
      if (!hasPlatformFee) {
        const feeConfig = await PaymentConfig.create({
          method: 'PlatformFee',
          accountNumber: 'PLATFORM_ANNUAL_FEE',
          bankDetails: 'GymSync Annual Partner Listing Fee',
          notes: 'Annual partner fee charged to gym owners after verification to go online.',
          amount: 20
        });
        configs.push(feeConfig);
      }
    }
    return res.json(configs);
  } catch (error) {
    console.error('getPaymentConfigs error:', error.message);
    return res.status(500).json({ message: 'Unable to load payment configs' });
  }
};

export const updatePaymentConfig = async (req, res) => {
  try {
    const { method } = req.params;
    const { accountNumber, bankDetails, notes, amount, adminPassword } = req.body;

    if (!['Easypaisa', 'JazzCash', 'PlatformFee'].includes(method)) {
      return res.status(400).json({ message: 'Unsupported payment method' });
    }

    if (!adminPassword) {
      return res.status(401).json({ message: 'Admin password verification is required to update payment accounts' });
    }

    const adminUser = await findAccountById(req.user._id, {
      includeAdmin: true,
      roleHint: req.user.role,
    });
    if (!adminUser) {
      return res.status(401).json({ message: 'Administrative user session invalid' });
    }

    const isMatch = await adminUser.matchPassword(adminPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Incorrect admin password. Action aborted.' });
    }

    const updateFields = { accountNumber, bankDetails, notes };
    if (method === 'PlatformFee' && amount !== undefined) {
      updateFields.amount = Number(amount) || 20;
    }

    const config = await PaymentConfig.findOneAndUpdate(
      { method },
      updateFields,
      { returnDocument: 'after', upsert: true }
    );

    return res.json(config);
  } catch (error) {
    console.error('updatePaymentConfig error:', error.message);
    return res.status(500).json({ message: 'Unable to update payment config' });
  }
};

export const getPendingPayments = async (req, res) => {
  try {
    const pending = await Payment.find({ status: 'PendingApproval' }).sort({ createdAt: -1 });
    return res.json(pending);
  } catch (error) {
    console.error('getPendingPayments error:', error.message);
    return res.status(500).json({ message: 'Unable to load pending payments' });
  }
};

export const approvePayment = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    payment.status = 'Completed';
    payment.approvedBy = req.user?.name || 'Admin';
    await payment.save();

    if (payment.paymentType === 'StoreOrder') {
      await Order.findOneAndUpdate(
        { paymentId: payment.paymentId, userName: payment.userName },
        { paymentStatus: 'Paid', orderStatus: 'Processing' }
      );
    }

    if (payment.paymentType === 'PlatformSubscription') {
      await User.findOneAndUpdate(
        { name: payment.userName },
        { isSubscribed: true, subscriptionPlan: 'Pro' },
        { new: true }
      );
    } else if (payment.paymentType === 'GymMembership') {
      const startDate = payment.joiningDate ? new Date(payment.joiningDate) : new Date();
      const expiresAt = new Date(startDate);
      expiresAt.setMonth(expiresAt.getMonth() + (payment.membershipType === 'Yearly' ? 12 : 1));
      const isFuture = startDate > new Date();

      await User.findOneAndUpdate(
        { name: payment.userName },
        {
          isSubscribed: true,
          subscribedGymName: payment.gymName,
          gymMembershipType: payment.membershipType,
          gymJoiningDate: startDate,
          gymMembershipExpiresAt: expiresAt,
          futureSubscribedGymName: isFuture ? payment.gymName : null,
          futureSubscriptionDate: isFuture ? startDate : null
        },
        { new: true }
      );
    }

    if (payment.paymentType === 'AnnualGymListingFee') {
      const targetGym = await Gym.findById(payment.gymId);
      if (targetGym) {
        const now = new Date();
        const expiresAt = new Date(now);
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);

        targetGym.subscriptionPaid = true;
        targetGym.subscriptionPaidAt = now;
        targetGym.subscriptionExpiresAt = expiresAt;
        targetGym.isOnline = true;
        targetGym.listingStatus = 'Online';
        await targetGym.save();

        try {
          await Notification.create({
            userId: String(payment.userId || targetGym.owner),
            recipientId: payment.userId || targetGym.owner,
            senderId: req.user._id,
            sender: 'GymSync Admin Billing',
            type: 'system',
            title: 'Gym Facility is Now Online! 🟢',
            message: `Your annual partner fee of Rs. ${payment.amount} for "${targetGym.name}" has been verified and approved by Admin. Your facility is now LIVE and visible to trainees on Explore Gyms!`,
            link: `/gym/${targetGym._id}`,
            relatedId: String(targetGym._id),
            isRead: false
          });
        } catch (nErr) {
          console.warn('Failed to notify owner of annual fee approval:', nErr.message);
        }
      }
    }

    return res.json({ message: 'Payment approved', payment });
  } catch (error) {
    console.error('approvePayment error:', error.message);
    return res.status(500).json({ message: 'Unable to approve payment' });
  }
};

export const rejectPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = '' } = req.body || {};

    const payment = await Payment.findById(id);
    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    payment.status = 'Rejected';
    payment.approvedBy = req.user?.name || 'Admin';
    if (reason) {
      payment.methodDetails = `${payment.methodDetails || ''} [Rejected: ${reason}]`.trim();
    }
    await payment.save();

    if (payment.paymentType === 'AnnualGymListingFee') {
      const targetGym = await Gym.findById(payment.gymId);
      if (targetGym) {
        targetGym.subscriptionPaid = false;
        targetGym.isOnline = false;
        targetGym.listingStatus = 'Pending Payment';
        await targetGym.save();

        try {
          await Notification.create({
            userId: String(payment.userId || targetGym.owner),
            recipientId: payment.userId || targetGym.owner,
            senderId: req.user._id,
            sender: 'GymSync Admin Billing',
            type: 'system',
            title: 'Annual Partner Fee Payment Rejected ❌',
            message: `Your payment of Rs. ${payment.amount} for "${targetGym.name}" was rejected by Admin.${reason ? ` Reason: ${reason}` : ' Please submit a valid TID or payment receipt.'}`,
            link: '/gym-owner',
            relatedId: String(targetGym._id),
            isRead: false
          });
        } catch (nErr) {
          console.warn('Failed to notify owner of payment rejection:', nErr.message);
        }
      }
    }

    return res.json({ message: 'Payment rejected', payment });
  } catch (error) {
    console.error('rejectPayment error:', error.message);
    return res.status(500).json({ message: 'Unable to reject payment' });
  }
};

// @desc    Track gym registration or payment status publicly
// @route   GET /api/payments/track/:code
// @access  Public
export const trackPaymentByCode = async (req, res) => {
  try {
    const { code } = req.params;
    if (!code) return res.status(400).json({ message: 'Tracking code is required' });

    const cleanCode = code.trim();
    const payment = await Payment.findOne({
      $or: [
        { trackingCode: cleanCode },
        { paymentId: cleanCode },
        { transactionRef: cleanCode }
      ]
    });

    if (!payment) {
      return res.status(404).json({ message: 'No gym registration or payment found with this tracking code' });
    }

    // Mask customer name for PII protection: "John Doe" -> "J*** D**"
    const maskName = (name) => {
      if (!name) return 'Customer';
      return name
        .split(' ')
        .map(part => (part.length <= 1 ? part : `${part[0]}${'*'.repeat(Math.min(part.length - 1, 4))}`))
        .join(' ');
    };

    const masked = maskName(payment.userName);

    res.json({
      type: 'GymRegistration',
      trackingCode: payment.trackingCode || payment.paymentId,
      paymentId: payment.paymentId,
      userName: masked,
      maskedUserName: masked,
      gymName: payment.gymName,
      paymentType: payment.paymentType,
      membershipType: payment.membershipType,
      amount: payment.amount,
      status: payment.status,
      joiningDate: payment.joiningDate,
      createdAt: payment.createdAt
    });
  } catch (err) {
    console.error('verifyPaymentSlip error:', err);
    res.status(500).json({ message: 'Failed to verify payment slip' });
  }
};
