import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../services/supabaseClient';
import { Send, X, Users, Globe } from 'lucide-react';

export default function ChatModule({ user, roomId, groupId, isOpen: isOpenProp, onToggle }) {
  const [isOpenLocal, setIsOpenLocal] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [activeTab, setActiveTab] = useState('global');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const messagesEndRef = useRef(null);

  // Controlled from parent when onToggle is provided, otherwise self-managed
  const isOpen = onToggle ? (isOpenProp ?? false) : isOpenLocal;
  const close = onToggle ? () => onToggle(false) : () => setIsOpenLocal(false);

  const getChatScope = () => {
    if (activeTab === 'room' && roomId) return `room-${roomId}`;
    if (activeTab === 'group' && groupId) return `group-${groupId}`;
    return 'global';
  };

  const getLocalMessages = () => {
    try {
      return JSON.parse(localStorage.getItem(`territory-chat-${getChatScope()}`) || '[]');
    } catch {
      return [];
    }
  };

  const saveLocalMessages = (nextMessages) => {
    localStorage.setItem(`territory-chat-${getChatScope()}`, JSON.stringify(nextMessages.slice(-50)));
  };

  const isMissingTableError = (error) => {
    const msg = error?.message || ''
    return error?.code === 'PGRST205' ||
           msg.includes("Could not find the table") ||
           msg.toLowerCase().includes('failed to fetch') ||
           msg.toLowerCase().includes('networkerror') ||
           error instanceof TypeError
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!user || !isOpen) return;

    const fetchMessages = async () => {
      let query = supabase
        .from('messages')
        .select('*, users (username, color)')
        .order('created_at', { ascending: true })
        .limit(50);

      if (activeTab === 'room' && roomId) {
        query = query.eq('room_id', roomId);
      } else if (activeTab === 'group' && groupId) {
        query = query.eq('group_id', groupId);
      } else {
        query = query.is('room_id', null).is('group_id', null);
      }

      const { data, error } = await query;
      if (isMissingTableError(error)) { setMessages(getLocalMessages()); return; }
      if (!error) setMessages(data || []);
    };

    fetchMessages();

    const channel = supabase
      .channel(`chat_messages_${activeTab}_${roomId ?? 'global'}_${groupId ?? 'none'}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const { data: userData } = await supabase
          .from('users').select('username, color').eq('id', payload.new.sender_id).single();
        const fullMessage = { ...payload.new, users: userData };
        if (activeTab === 'global' && !payload.new.room_id && !payload.new.group_id) {
          setMessages(prev => prev.some(m => m.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        } else if (activeTab === 'room' && payload.new.room_id === roomId) {
          setMessages(prev => prev.some(m => m.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        } else if (activeTab === 'group' && payload.new.group_id === groupId) {
          setMessages(prev => prev.some(m => m.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, activeTab, roomId, groupId, isOpen]);

  const sendMessage = async (e) => {
    e?.preventDefault();
    const content = newMessage.trim();
    if (!content || !user || isSending) return;

    const messageData = {
      sender_id: user.id,
      content,
      room_id: activeTab === 'room' ? roomId : null,
      group_id: activeTab === 'group' ? groupId : null,
    };

    const tempId = `pending-${Date.now()}`;
    const pendingMessage = {
      ...messageData, id: tempId,
      users: { username: user.username, color: user.color },
      created_at: new Date().toISOString(),
    };

    setSendError('');
    setIsSending(true);
    setNewMessage('');
    setMessages(prev => [...prev, pendingMessage]);

    const { data, error } = await supabase
      .from('messages').insert(messageData).select('*, users (username, color)').single();

    if (isMissingTableError(error)) {
      setMessages(prev => {
        const next = prev.map(m => (m.id === tempId ? { ...pendingMessage, id: `local-${Date.now()}` } : m));
        saveLocalMessages(next);
        return next;
      });
    } else if (error) {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setNewMessage(content);
      setSendError(error.message || 'Mesazhi nuk u dërgua.');
    } else if (data) {
      setMessages(prev => prev.map(m => (m.id === tempId ? data : m)));
    }
    setIsSending(false);
  };

  if (!isOpen) return null;

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h3>CHAT</h3>
        <div className="chat-tabs">
          <button type="button" className={activeTab === 'global' ? 'active' : ''} onClick={() => setActiveTab('global')} title="Global">
            <Globe size={15} />
          </button>
          {roomId && (
            <button type="button" className={activeTab === 'room' ? 'active' : ''} onClick={() => setActiveTab('room')} title="Dhoma">
              <Users size={15} />
            </button>
          )}
          {groupId && (
            <button type="button" className={activeTab === 'group' ? 'active' : ''} onClick={() => setActiveTab('group')} title="Grupi">
              <Users size={15} />
            </button>
          )}
        </div>
        <button type="button" className="chat-close" onClick={close}>
          <X size={18} />
        </button>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div style={{ color: 'var(--text-dim)', fontSize: '12px', textAlign: 'center', padding: '20px 0' }}>
            Asnjë mesazh ende.
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.sender_id === user.id ? 'mine' : ''}`}>
            <span className="sender" style={{ color: msg.users?.color }}>
              {msg.users?.username}
            </span>
            <span className="content">{msg.content}</span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder="Shkruaj..."
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e); } }}
          autoComplete="off"
        />
        <button type="submit" disabled={isSending || !newMessage.trim()}>
          <Send size={16} />
        </button>
      </form>
      {sendError && <p className="chat-error">{sendError}</p>}
    </div>
  );
}
