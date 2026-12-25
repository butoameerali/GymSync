import React, { useState, useEffect, useRef } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { MessageSquare, Send, Search, RefreshCw, User, X, AlertCircle, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

const TrainerChatPage = () => {
  const { user, authHeaders } = useAdminAuth();
  const myName = user?.name || 'Fitness Trainer';

  const [conversations, setConversations] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [convoError, setConvoError] = useState(null);
  const [clearingChat, setClearingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const fetchConversations = async () => {
    try {
      setLoadingConvos(true);
      setConvoError(null);
      const res = await fetch('/api/chat/conversations', { headers: authHeaders() });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Failed to load conversations (${res.status})`);
      }
      const data = await res.json();
      setConversations(Array.isArray(data) ? data : (data.conversations || []));
    } catch (err) {
      setConvoError(err.message || 'Could not load conversations.');
    } finally {
      setLoadingConvos(false);
    }
  };

  // Debounced server-side user search by name or email (never loads all users at once)
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchingUsers(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearchingUsers(true);
        const res = await fetch(`/api/plans/trainer/users?q=${encodeURIComponent(q)}`, {
          headers: authHeaders()
        });
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data) ? data.filter(u => u.name !== myName) : []);
        }
      } catch {
        // ignore
      } finally {
        setSearchingUsers(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  const fetchMessages = async (contactName) => {
    if (!contactName) return;
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(myName)}/${encodeURIComponent(contactName)}`, {
        headers: authHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : (data.messages || []));
        fetch(`/api/chat/read/${encodeURIComponent(contactName)}`, {
          method: 'PATCH',
          headers: authHeaders()
        }).catch(() => {});
      }
    } catch {
      toast.error('Failed to load messages');
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (selectedContact) {
      fetchMessages(selectedContact);
      const interval = setInterval(() => fetchMessages(selectedContact), 6000);
      return () => clearInterval(interval);
    }
  }, [selectedContact]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!selectedContact || !text.trim()) return;
    try {
      setSending(true);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders()
        },
        body: JSON.stringify({
          sender: myName,
          receiver: selectedContact,
          text: text.trim()
        })
      });
      if (res.ok) {
        setText('');
        await fetchMessages(selectedContact);
        fetchConversations();
      } else {
        toast.error('Failed to send message');
      }
    } catch {
      toast.error('Network error sending message');
    } finally {
      setSending(false);
    }
  };

  const handleClearConversation = async () => {
    if (!selectedContact) return;
    if (!window.confirm(`Clear all messages with ${selectedContact}? This cannot be undone.`)) {
      return;
    }
    try {
      setClearingChat(true);
      const res = await fetch(`/api/chat/conversation/${encodeURIComponent(selectedContact)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to clear conversation');
      }
      toast.success(data.message || `Conversation with ${selectedContact} cleared`);
      setMessages([]);
      setSelectedContact(null);
      await fetchConversations();
    } catch (err) {
      toast.error(err.message || 'Could not clear conversation');
    } finally {
      setClearingChat(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredConvos = conversations.filter(c =>
    !q || String(c.contact || c.name || '').toLowerCase().includes(q)
  );
  const convoNames = new Set(conversations.map(c => c.contact || c.name || c._id));
  const filteredSearchUsers = searchResults.filter(u => !convoNames.has(u.name));

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MessageSquare size={24} color="#60a5fa" /> Messages &amp; Chat
          </h1>
          <p style={{ margin: '4px 0 0 0', color: '#94a3b8', fontSize: '0.88rem' }}>
            View recent conversations or search any user by name or email to start a chat.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => { fetchConversations(); if (selectedContact) fetchMessages(selectedContact); }}>
          <RefreshCw size={14} style={{ marginRight: '6px' }} /> Refresh
        </button>
      </div>

      {convoError && (
        <div
          className="glass-panel"
          style={{
            padding: '12px 16px',
            marginBottom: '16px',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            background: 'rgba(127, 29, 29, 0.25)',
            color: '#fca5a5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
            <AlertCircle size={17} />
            <span>{convoError}</span>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={fetchConversations}
            disabled={loadingConvos}
          >
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="trainer-chat-grid">
        {/* Left Sidebar: Search & Recent Chats */}
        <div
          className="trainer-chat-sidebar"
          style={{
            background: '#111827',
            border: '1px solid #1f2937',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          <div style={{ padding: '12px', borderBottom: '1px solid #1f2937' }}>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="text"
                placeholder="Search user by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '9px 30px 9px 32px',
                  color: '#f8fafc',
                  fontSize: '0.85rem'
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {/* Search Results when user types 2+ chars */}
            {q.length >= 2 && (
              <div style={{ marginBottom: '12px' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase', padding: '6px 8px' }}>
                  {searchingUsers ? 'Searching users...' : `Search Results (${filteredSearchUsers.length})`}
                </div>
                {!searchingUsers && filteredSearchUsers.length === 0 ? (
                  <div style={{ padding: '6px 10px', fontSize: '0.8rem', color: '#64748b' }}>
                    No new users matched "{search.trim()}".
                  </div>
                ) : (
                  filteredSearchUsers.map(u => (
                    <button
                      key={u._id}
                      onClick={() => { setSelectedContact(u.name); setSearch(''); }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: selectedContact === u.name ? 'rgba(59, 130, 246, 0.18)' : 'rgba(30, 41, 59, 0.45)',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        padding: '9px 10px',
                        marginBottom: '4px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: '#f8fafc'
                      }}
                    >
                      <User size={15} color="#60a5fa" />
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{u.name}</div>
                        <div style={{ fontSize: '0.73rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {u.email}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Recent Conversations */}
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', padding: '6px 8px' }}>
              Recent Chats ({filteredConvos.length})
            </div>
            {loadingConvos ? (
              <div style={{ padding: '12px', color: '#94a3b8', fontSize: '0.82rem' }}>Loading conversations...</div>
            ) : filteredConvos.length === 0 ? (
              <div style={{ padding: '14px 10px', color: '#64748b', fontSize: '0.82rem', lineHeight: 1.5 }}>
                No conversations yet. Type a user's name or email in the search bar above to start a chat.
              </div>
            ) : (
              filteredConvos.map((c, idx) => {
                const name = c.contact || c.name || 'User';
                const active = selectedContact === name;
                return (
                  <button
                    key={idx}
                    onClick={() => setSelectedContact(name)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: active ? 'rgba(59, 130, 246, 0.18)' : 'transparent',
                      border: active ? '1px solid rgba(59, 130, 246, 0.4)' : '1px solid transparent',
                      borderRadius: '8px',
                      padding: '10px',
                      marginBottom: '4px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      color: '#f8fafc'
                    }}
                  >
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{name}</div>
                      {c.lastMessage && (
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {c.lastMessage}
                        </div>
                      )}
                    </div>
                    {c.unreadCount > 0 && (
                      <span style={{ background: '#3b82f6', color: '#fff', fontSize: '0.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: '9999px' }}>
                        {c.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Window */}
        <div
          className="trainer-chat-window"
          style={{
            background: '#111827',
            border: '1px solid #1f2937',
            borderRadius: '14px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {!selectedContact ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#64748b', padding: '20px', textAlign: 'center' }}>
              <MessageSquare size={42} style={{ marginBottom: '10px', opacity: 0.5 }} />
              <p style={{ margin: 0, fontSize: '0.95rem', color: '#94a3b8' }}>Select a conversation or search a user by name/email to message.</p>
            </div>
          ) : (
            <>
              <div style={{ padding: '14px 18px', borderBottom: '1px solid #1f2937', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: '#0f172a' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60a5fa', fontWeight: 700 }}>
                    {selectedContact.charAt(0).toUpperCase()}
                  </div>
                  <strong style={{ color: '#f8fafc', fontSize: '0.98rem' }}>{selectedContact}</strong>
                </div>
                <button
                  type="button"
                  onClick={handleClearConversation}
                  disabled={clearingChat}
                  className="btn-admin btn-admin-danger btn-sm"
                  title={`Clear conversation with ${selectedContact}`}
                >
                  <Trash2 size={14} />
                  <span>{clearingChat ? 'Clearing...' : 'Clear Chat'}</span>
                </button>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#64748b', marginTop: '40px', fontSize: '0.88rem' }}>
                    No messages yet. Say hello to {selectedContact}!
                  </div>
                ) : (
                  messages.map((m, i) => {
                    const isMe = m.sender === myName;
                    return (
                      <div
                        key={m._id || i}
                        style={{
                          alignSelf: isMe ? 'flex-end' : 'flex-start',
                          maxWidth: '72%',
                          background: isMe ? '#2563eb' : '#1e293b',
                          color: '#f8fafc',
                          padding: '10px 14px',
                          borderRadius: '12px',
                          fontSize: '0.88rem',
                          lineHeight: 1.45
                        }}
                      >
                        <div>{m.text || m.message}</div>
                        {m.createdAt && (
                          <div style={{ fontSize: '0.68rem', opacity: 0.65, marginTop: '4px', textAlign: 'right' }}>
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} style={{ padding: '12px 16px', borderTop: '1px solid #1f2937', display: 'flex', gap: '10px', background: '#0f172a' }}>
                <input
                  type="text"
                  placeholder={`Message ${selectedContact}...`}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  style={{
                    flex: 1,
                    background: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    color: '#f8fafc',
                    fontSize: '0.9rem'
                  }}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Send size={15} /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrainerChatPage;
