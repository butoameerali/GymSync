import crypto from 'crypto';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { findAccountById } from '../utils/accountResolver.js';
import PaymentConfig from '../models/PaymentConfig.js';
import Gym from '../models/Gym.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import Stripe from 'stripe';
import { validateAndApplyCoupon } from './couponController.js';
import { checkSlotAvailability } from '../utils/slotAvailability.js';
const getStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('Stripe is not configured on this server.');
  return new Stripe(secretKey);
};

const getDefaultConfigs = () => {
  const accountNumber = process.env.PAYMENT_ACCOUNT_NUMBER;
  return [
    {
      method: 'Stripe',
      isEnabled: true,
      accountNumber: 'STRIPE_GATEWAY',
      bankDetails: 'GymSync Store Card Checkout (Stripe)',
      notes: 'Used for GymSync Store purchases only — NOT required for facility bookings.',
      scope: 'Store'
    },
    {
      method: 'Easypaisa',
      isEnabled: true,
      accountNumber: accountNumber || '',
      bankDetails: 'Easypaisa Account',
      notes: 'Send proof screenshot after transfer. Facility owner approval is required.',
      scope: 'All'
    },
    {
      method: 'JazzCash',
      isEnabled: true,
      accountNumber: accountNumber || '',
      bankDetails: 'JazzCash Account',
      notes: 'Send proof screenshot after transfer. Facility owner approval is required.',
      scope: 'All'
    },
    {
      method: 'BankTransfer',
      isEnabled: true,
      accountNumber: '',
      bankDetails: 'Bank Transfer Account',
      notes: 'Upload transfer receipt screenshot for owner verification.',
      scope: 'Facility'
    },
    {
      method: 'Cash',
      isEnabled: true,
      accountNumber: 'CASH_AT_FACILITY',
      bankDetails: 'Cash Payment (Owner Confirms Timing)',
      notes: 'Facility owner will message/confirm cash payment time before locking your booking.',
      scope: 'Facility'
    },
    {
      method: 'PlatformFee',
      isEnabled: true,
      accountNumber: 'PLATFORM_LISTING_FEE',
      bankDetails: 'GymSync Facility Partner Listing Fee',
      notes: 'Dynamic fee & duration controlled by Admin for facility owners.',
      amount: 20,
      durationMonths: 12,
      scope: 'PlatformFee'
    }
  ];
};

export const createPaymentIntent = async (req, res) => {
  try {
    const { amount, currency = 'usd', email, cardholderName } = req.body;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 1000000) {
      return res.status(400).json({ message: 'Valid positive payment amount is required' });
    }
    const stripe = getStripe();
    
    // Stripe expects amount in lowest denomination (e.g., cents/paisa)
    const intentParams = {
      amount: Math.round(numericAmount * 100),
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
      bookingDate = null,
      hoursCount = 1,
      timeSlot = '',
      timeSlotId = null,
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

    // Check dynamic Admin payment method toggle (disabled methods are rejected server-side too)
    const configKey = paymentMethod === 'Card' ? 'Stripe' : paymentMethod;
    const methodConfig = await PaymentConfig.findOne({ method: configKey }).lean();
    if (methodConfig && methodConfig.isEnabled === false) {
      return res.status(403).json({
        message: `${paymentMethod} payment method is currently disabled by administration.`
      });
    }

    // Facility bookings go directly to the facility owner — Stripe is reserved for GymSync Store
    if (paymentType === 'GymMembership' && (paymentMethod === 'Stripe' || paymentMethod === 'Card')) {
      return res.status(400).json({
        message: 'Facility bookings are paid directly to the facility owner via JazzCash, Easypaisa, Bank Transfer, or Cash. Stripe is only used for the GymSync Store.'
      });
    }

    const trackingCode = `GS-GYM-${crypto.randomInt(100000, 1000000)}`;
    let status = 'PendingApproval';
    if (paymentMethod === 'Cash') {
      status = 'PendingCash';
    }
    let finalAmount = numericAmount;

    let effectiveTransactionRef = (transactionRef || '').trim();
    if (!effectiveTransactionRef && screenshotUrl && !screenshotUrl.startsWith('http://') && !screenshotUrl.startsWith('https://') && !screenshotUrl.startsWith('data:')) {
      effectiveTransactionRef = screenshotUrl.trim();
    }
    if (!effectiveTransactionRef && paymentMethod === 'Cash') {
      effectiveTransactionRef = trackingCode;
    }

    if (paymentMethod === 'Stripe' || paymentMethod === 'Card') {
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

          const allowedCurrencies = ['usd', 'pkr'];
          const requestedCurrency = String(req.body.currency || 'usd').trim().toLowerCase();
          const expectedCurrency = allowedCurrencies.includes(requestedCurrency) ? requestedCurrency : 'usd';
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
    let targetFacility = null;
    if (resolvedGymId) {
      try { targetFacility = await Gym.findById(resolvedGymId); } catch {}
    }
    if (!targetFacility && gymName) {
      try {
        targetFacility = await Gym.findOne({ name: gymName });
        if (targetFacility) resolvedGymId = targetFacility._id;
      } catch {}
    }

    // Slot selection & strict capacity validation for facility memberships
    let resolvedTimeSlot = String(timeSlot || '').trim();
    let resolvedTimeSlotId = timeSlotId || null;
    if (paymentType === 'GymMembership' && targetFacility && Array.isArray(targetFacility.timeSlots) && targetFacility.timeSlots.some(s => s.isActive !== false)) {
      if (!resolvedTimeSlot && !resolvedTimeSlotId) {
        return res.status(400).json({
          message: 'Please select an available time slot for this facility to avoid overcrowding.'
        });
      }
      const slotInfo = await checkSlotAvailability(targetFacility, { timeSlotId: resolvedTimeSlotId, timeSlot: resolvedTimeSlot });
      if (!slotInfo) {
        return res.status(400).json({
          message: 'Selected time slot does not exist or is inactive for this facility.'
        });
      }
      if (slotInfo.isFull) {
        return res.status(409).json({
          message: `Slot "${slotInfo.label}" is already FULL (${slotInfo.confirmedCount}/${slotInfo.maxCapacity}). Please choose another time slot.`
        });
      }
      resolvedTimeSlot = slotInfo.label;
      resolvedTimeSlotId = slotInfo._id;
    }

    // Respect facility owner approval requirement for Card/Online/Cash bookings
    if (paymentType === 'GymMembership' && targetFacility && targetFacility.requireOwnerApproval !== false) {
      if (paymentMethod === 'Cash') {
        status = 'PendingCash';
      } else {
        // Card / Easypaisa / JazzCash / BankTransfer / Online all wait for owner approval
        status = 'PendingApproval';
      }
    }

    const validMembershipType = ['Monthly', 'Yearly', 'Hourly'].includes(membershipType) ? membershipType : 'Monthly';
    const startDate = bookingDate ? new Date(bookingDate) : (joiningDate ? new Date(joiningDate) : new Date());
    const expiryDate = new Date(startDate);
    if (validMembershipType === 'Hourly') {
      expiryDate.setHours(expiryDate.getHours() + Math.max(1, Number(hoursCount) || 1));
    } else {
      expiryDate.setMonth(expiryDate.getMonth() + (validMembershipType === 'Yearly' ? 12 : 1));
    }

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
      membershipType: validMembershipType,
      bookingDate: validMembershipType === 'Hourly' ? startDate : null,
      hoursCount: validMembershipType === 'Hourly' ? Math.max(1, Number(hoursCount) || 1) : 1,
      joiningDate: startDate,
      membershipExpiresAt: expiryDate,
      timeSlot: resolvedTimeSlot,
      timeSlotId: resolvedTimeSlotId
    });

    // Server-side minimum fee check for direct-completed payments (prevent $0.01 upgrades / approvals)
    if (status === 'Completed' && paymentType === 'PlatformSubscription') {
      const proConfig = await PaymentConfig.findOne({ method: 'PlatformFee' }).lean();
      const minSubFee = (proConfig && Number(proConfig.amount) > 0) ? Number(proConfig.amount) : 10;
      if (finalAmount < minSubFee) {
        return res.status(400).json({
          message: `Payment amount (${finalAmount}) is below the required subscription fee (${minSubFee}).`
        });
      }
    }

    if (status === 'Completed' && paymentType === 'GymMembership' && targetFacility && Number(targetFacility.monthlyFee) > 0) {
      let baseFee = Number(targetFacility.monthlyFee);
      if (validMembershipType === 'Yearly') {
        const discountPct = Math.min(Math.max(Number(targetFacility.yearlyDiscountPercent) || 0, 0), 90);
        baseFee = baseFee * 12 * (1 - discountPct / 100);
      } else if (validMembershipType === 'Hourly') {
        baseFee = 0; // hourly pricing is per-facility / optional
      }
      if (appliedCoupon && Number(appliedCoupon.discountPercent) > 0) {
        baseFee = baseFee * (1 - Math.min(Number(appliedCoupon.discountPercent), 95) / 100);
      } else if (appliedCoupon && Number(appliedCoupon.discountAmount) > 0) {
        baseFee = Math.max(0, baseFee - Number(appliedCoupon.discountAmount));
      }
      if (baseFee > 0 && finalAmount + 0.05 < baseFee) {
        return res.status(400).json({
          message: `Payment amount (${finalAmount}) does not meet the required membership fee (${Math.round(baseFee * 100) / 100}).`
        });
      }
    }

    // If this is a completed gym registration via Stripe, ensure ownership and fee before approving
    if (status === 'Completed' && paymentType === 'GymRegistration') {
      try {
        const platformConfig = await PaymentConfig.findOne({ method: 'PlatformFee' }).lean();
        const minRegFee = (platformConfig && Number(platformConfig.amount) > 0) ? Number(platformConfig.amount) : 20;
        let gym = await Gym.findOne({ name: gymName });
        if (gym) {
          const isOwner = (gym.owner && String(gym.owner) === String(userId)) || (gym.ownerName && gym.ownerName === userName);
          if (!isOwner) {
            return res.status(403).json({ message: 'You are not authorized to complete registration for this gym.' });
          }
          if (finalAmount < minRegFee) {
            return res.status(400).json({ message: `Payment amount (${finalAmount}) is below the required registration fee (${minRegFee}).` });
          }
          gym.approvalStatus = 'Approved';
          await gym.save();
        } else {
          if (finalAmount < minRegFee) {
            return res.status(400).json({ message: `Payment amount (${finalAmount}) is below the required registration fee (${minRegFee}).` });
          }
          await Gym.create({
            name: gymName,
            owner: userId,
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
        const gymQuery = [];
        if (resolvedGymId && /^[0-9a-fA-F]{24}$/.test(String(resolvedGymId))) gymQuery.push({ _id: resolvedGymId });
        if (gymName) gymQuery.push({ name: gymName });
        const targetGym = gymQuery.length > 0 ? await Gym.findOne({ $or: gymQuery }) : null;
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
              ? `${userName} booked a ${payment.membershipType} pass${resolvedTimeSlot ? ` for slot [${resolvedTimeSlot}]` : ''} starting ${startDate.toLocaleDateString()}. Collect Rs. ${finalAmount} cash at reception & approve. Pass: ${trackingCode}`
              : isCard
              ? `${userName} paid Rs. ${finalAmount} via Card${resolvedTimeSlot ? ` for slot [${resolvedTimeSlot}]` : ''}. Membership active!`
              : `${userName} submitted an online payment (${paymentMethod}, Ref: ${effectiveTransactionRef || 'N/A'}) of Rs. ${finalAmount}${resolvedTimeSlot ? ` for slot [${resolvedTimeSlot}]` : ''}. Please verify & approve.`,
            link: '/owner-dashboard?tab=members',
            isRead: false
          });
        }
      } catch (nErr) {
        console.warn('Failed to notify owner of payment:', nErr.message);
      }
    }

    if ((paymentMethod === 'Stripe' || paymentMethod === 'Card') && status === 'Completed' && paymentType === 'PlatformSubscription') {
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
    const includeDisabled = String(req.query?.includeDisabled || '').toLowerCase() === 'true';
    const defaults = getDefaultConfigs();
    for (const def of defaults) {
      await PaymentConfig.updateOne(
        { method: def.method },
        { $setOnInsert: def },
        { upsert: true }
      );
    }
    const query = includeDisabled ? {} : { isEnabled: { $ne: false } };
    const configs = await PaymentConfig.find(query).sort({ method: 1 });
    return res.json(configs);
  } catch (error) {
    console.error('getPaymentConfigs error:', error.message);
    return res.status(500).json({ message: 'Unable to load payment configs' });
  }
};

export const updatePaymentConfig = async (req, res) => {
  try {
    const { method } = req.params;
    const { accountNumber, bankDetails, notes, amount, durationMonths, isEnabled, scope, adminPassword } = req.body;

    if (!['Stripe', 'Easypaisa', 'JazzCash', 'BankTransfer', 'Cash', 'PlatformFee'].includes(method)) {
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

    const updateFields = {};
    if (accountNumber !== undefined) updateFields.accountNumber = accountNumber;
    if (bankDetails !== undefined) updateFields.bankDetails = bankDetails;
    if (notes !== undefined) updateFields.notes = notes;
    if (isEnabled !== undefined) updateFields.isEnabled = Boolean(isEnabled);
    if (scope !== undefined) updateFields.scope = scope;
    if (method === 'PlatformFee') {
      if (amount !== undefined) updateFields.amount = Math.max(0, Number(amount) || 0);
      if (durationMonths !== undefined) updateFields.durationMonths = Math.max(1, Number(durationMonths) || 12);
    }

    const config = await PaymentConfig.findOneAndUpdate(
      { method },
      { $set: updateFields },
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
    if (payment.status === 'Completed') {
      return res.status(400).json({ message: 'Payment is already approved and completed' });
    }
    if (payment.status === 'Rejected') {
      return res.status(400).json({ message: 'Rejected payment cannot be approved' });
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
    if (payment.status === 'Completed') {
      return res.status(400).json({ message: 'Payment is already approved and completed' });
    }
    if (payment.status === 'Rejected') {
      return res.status(400).json({ message: 'Rejected payment cannot be approved' });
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

// @desc    Get full payment transaction ledger for Admin with search, filters, and pagination
// @route   GET /api/payments/admin/history
// @access  Private / SuperAdmin, Admin
export const getPaymentHistory = async (req, res) => {
  try {
    const {
      status = 'All',
      method = 'All',
      search = '',
      from = '',
      to = '',
      page = 1,
      limit = 25,
    } = req.query;

    const filter = {};
    if (typeof status === 'string' && status && status !== 'All') {
      filter.status = status;
    }
    if (typeof method === 'string' && method && method !== 'All') {
      filter.paymentMethod = method;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { userName: rx },
        { gymName: rx },
        { paymentId: rx },
        { transactionRef: rx },
        { trackingCode: rx },
      ];
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) {
        const fromDate = new Date(from);
        if (!Number.isNaN(fromDate.getTime())) filter.createdAt.$gte = fromDate;
      }
      if (to) {
        const toDate = new Date(to);
        if (!Number.isNaN(toDate.getTime())) {
          toDate.setHours(23, 59, 59, 999);
          filter.createdAt.$lte = toDate;
        }
      }
      if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [items, total, summaryAgg] = await Promise.all([
      Payment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Payment.countDocuments(filter),
      Payment.aggregate([
        { $match: { ...filter, status: 'Completed' } },
        { $group: { _id: null, completedVolume: { $sum: '$amount' }, completedCount: { $sum: 1 } } },
      ]),
    ]);

    return res.json({
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
      completedVolume: summaryAgg[0]?.completedVolume || 0,
      completedCount: summaryAgg[0]?.completedCount || 0,
    });
  } catch (error) {
    console.error('getPaymentHistory error:', error);
    return res.status(500).json({ message: 'Failed to load payment history' });
  }
};
