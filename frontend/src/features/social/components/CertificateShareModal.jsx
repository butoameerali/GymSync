import React, { useEffect, useState } from 'react';
import { Award, Copy, Download, ExternalLink, Send, Share2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { generateCertificateImage } from '../utils/certificateCanvas';
import { postService } from '../../../services/postService';

export default function CertificateShareModal({
  isOpen,
  onClose,
  userName = 'Athlete',
  defaultProgramTitle = '12-Week Strength & Conditioning',
  onPostPublished,
}) {
  const [programTitle, setProgramTitle] = useState(defaultProgramTitle);
  const [statsText, setStatsText] = useState('100% Program Completed • Consistency Champion');
  const [caption, setCaption] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [certFile, setCertFile] = useState(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedPost, setPublishedPost] = useState(null);

  const completionDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  useEffect(() => {
    if (!isOpen) return;
    setPublishedPost(null);
    setCaption(
      `🏆 Congrats! I just completed "${programTitle || 'my fitness program'}" on GymSync! ${
        statsText ? `\n${statsText}` : ''
      }\n\n#GymSync #ProgramComplete #FitnessAchievement`
    );
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    generateCertificateImage({
      userName,
      programTitle: programTitle || 'Fitness Program',
      completionDate,
      statsText,
    }).then(({ dataUrl, file }) => {
      if (!active) return;
      setPreviewUrl(dataUrl);
      setCertFile(file);
    });
    return () => {
      active = false;
    };
  }, [isOpen, userName, programTitle, statsText, completionDate]);

  if (!isOpen) return null;

  const publicUrl = publishedPost?._id
    ? `${window.location.origin}/post/${publishedPost._id}`
    : `${window.location.origin}/profile/${encodeURIComponent(userName)}`;

  const handlePublish = async () => {
    if (!caption.trim()) {
      toast.warning('Please enter a congratulatory message.');
      return;
    }
    setIsPublishing(true);
    try {
      const formData = new FormData();
      formData.append('content', caption.trim());
      formData.append('postType', 'achievement');
      formData.append('title', `Completed: ${programTitle}`);
      if (certFile) {
        formData.append('media', certFile);
      }
      const created = await postService.createPost(formData);
      created.author = { name: userName, role: localStorage.getItem('gymsync_role') || 'User' };
      setPublishedPost(created);
      onPostPublished && onPostPublished(created);
      toast.success('Certificate posted to your GymSync feed & profile!');
    } catch (err) {
      toast.error(err.message || 'Failed to publish certificate post.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyPublicLink = () => {
    navigator.clipboard.writeText(publicUrl);
    toast.success('Public link copied! Share it anywhere.');
  };

  const handleNativeShare = async () => {
    const shareText = `${caption}\n\nView my GymSync achievement: ${publicUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${userName} completed ${programTitle} on GymSync!`,
          text: shareText,
          url: publicUrl,
        });
      } catch {
        // user cancelled
      }
    } else {
      handleCopyPublicLink();
    }
  };

  const handleDownloadPng = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `GymSync-Certificate-${(programTitle || 'Program').replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const encodedText = encodeURIComponent(
    `🏆 I just completed "${programTitle}" on GymSync! Check it out: ${publicUrl}`
  );

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 15, 0.84)',
        backdropFilter: 'blur(6px)',
        zIndex: 1300,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--card-bg, #0f172a)',
          border: '1px solid var(--card-border, rgba(255,255,255,0.12))',
          borderRadius: '18px',
          width: '100%',
          maxWidth: '540px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={20} color="#fbbf24" />
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Share Program Certificate
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Certificate Preview */}
        {previewUrl && (
          <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(251, 191, 36, 0.35)' }}>
            <img
              src={previewUrl}
              alt="Certificate Preview"
              style={{ width: '100%', display: 'block', objectFit: 'cover' }}
            />
          </div>
        )}

        {!publishedPost ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Completed Program Name
                <input
                  type="text"
                  value={programTitle}
                  onChange={(e) => setProgramTitle(e.target.value)}
                  placeholder="e.g. 8-Week Fat Loss Challenge"
                  className="input-field"
                  style={{ marginTop: '4px' }}
                />
              </label>

              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Achievement Highlight (Workouts / Duration / Result)
                <input
                  type="text"
                  value={statsText}
                  onChange={(e) => setStatsText(e.target.value)}
                  placeholder="e.g. 24 Workouts • 150k Steps • 95% Consistency"
                  className="input-field"
                  style={{ marginTop: '4px' }}
                />
              </label>

              <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Congrats Post Text (use #tags freely)
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="input-field"
                  style={{ marginTop: '4px', resize: 'vertical' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Download size={14} /> Download PNG
              </button>

              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing}
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Send size={15} /> {isPublishing ? 'Publishing...' : 'Publish Congrats Post'}
              </button>
            </div>
          </>
        ) : (
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ fontWeight: 700, color: '#10b981', fontSize: '0.92rem' }}>
              🎉 Published! Share your achievement link on social media:
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleCopyPublicLink}
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Copy size={14} /> Copy Public Link
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Share2 size={14} /> Share
              </button>
              <a
                href={`https://wa.me/?text=${encodedText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <ExternalLink size={14} /> WhatsApp
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodedText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <ExternalLink size={14} /> X / Twitter
              </a>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="btn btn-outline btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Download size={14} /> Save Image
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
