import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../services/supabaseClient';
import { MessageCircle, Send, X, Users, Globe } from 'lucide-react';

export default function ChatModule({ user, roomId, groupId }) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('global'); // 'global', 'room', 'group'
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const messagesEndRef = useRef(null);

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

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!user) return;

    // Fetch initial messages
    const fetchMessages = async () => {
      let query = supabase
        .from('messages')
        .select(`
          *,
          users (username, color)
        `)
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
      if (isMissingTableError(error)) {
        setMessages(getLocalMessages());
        return;
      }
      if (!error) setMessages(data || []);
    };

    fetchMessages();

    // Subscribe to new messages
    const channel = supabase
      .channel('chat_messages')
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'messages' 
      }, async (payload) => {
        const { data: userData } = await supabase
          .from('users')
          .select('username, color')
          .eq('id', payload.new.sender_id)
          .single();
        
        const fullMessage = { ...payload.new, users: userData };

        // Filter based on active tab
        if (activeTab === 'global' && !payload.new.room_id && !payload.new.group_id) {
          setMessages(prev => prev.some(msg => msg.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        } else if (activeTab === 'room' && payload.new.room_id === roomId) {
          setMessages(prev => prev.some(msg => msg.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        } else if (activeTab === 'group' && payload.new.group_id === groupId) {
          setMessages(prev => prev.some(msg => msg.id === fullMessage.id) ? prev : [...prev, fullMessage]);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, activeTab, roomId, groupId]);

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
      ...messageData,
      id: tempId,
      users: { username: user.username, color: user.color },
      created_at: new Date().toISOString(),
    };

    setSendError('');
    setIsSending(true);
    setNewMessage('');
    setMessages(prev => [...prev, pendingMessage]);

    const { data, error } = await supabase
      .from('messages')
      .insert(messageData)
      .select(`
        *,
        users (username, color)
      `)
      .single();

    if (isMissingTableError(error)) {
      setMessages(prev => {
        const next = prev.map(msg => (msg.id === tempId ? { ...pendingMessage, id: `local-${Date.now()}` } : msg));
        saveLocalMessages(next);
        return next;
      });
    } else if (error) {
      setMessages(prev => prev.filter(msg => msg.id !== tempId));
      setNewMessage(content);
      setSendError(error.message || 'Mesazhi nuk u dergua.');
    } else if (data) {
      setMessages(prev => prev.map(msg => (msg.id === tempId ? data : msg)));
    }

    setIsSending(false);
  };

  const handleMessageKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;

    e.preventDefault();
    sendMessage(e);
  };

  return (
    <div className={`chat-container ${isOpen ? 'open' : ''}`}>
      {!isOpen && (
        <button type="button" className="chat-toggle" onClick={() => setIsOpen(true)}>
          <MessageCircle size={24} />
        </button>
      )}

      {isOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <h3>CHAT</h3>
            <div className="chat-tabs">
              <button
                type="button"
                className={activeTab === 'global' ? 'active' : ''} 
                onClick={() => setActiveTab('global')}
                title="Global Chat"
              >
                <Globe size={16} />
              </button>
              {roomId && (
                <button
                  type="button"
                  className={activeTab === 'room' ? 'active' : ''} 
                  onClick={() => setActiveTab('room')}
                  title="Room Chat"
                >
                  <Users size={16} />
                </button>
              )}
              {groupId && (
                <button
                  type="button"
                  className={activeTab === 'group' ? 'active' : ''} 
                  onClick={() => setActiveTab('group')}
                  title="Group Chat"
                >
                  <Users size={16} />
                </button>
              )}
            </div>
            <button type="button" className="chat-close" onClick={() => setIsOpen(false)}>
              <X size={20} />
            </button>
          </div>

          <div className="chat-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`message ${msg.sender_id === user.id ? 'mine' : ''}`}>
                <span className="sender" style={{ color: msg.users?.color }}>
                  {msg.users?.username}:
                </span>
                <span className="content">{msg.content}</span>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form className="chat-input" onSubmit={sendMessage}>
            <input
              type="text"
              placeholder="Shkruaj një mesazh..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleMessageKeyDown}
            />
            <button type="submit" disabled={isSending || !newMessage.trim()}>
              <Send size={18} />
            </button>
          </form>
          {sendError && <p className="chat-error">{sendError}</p>}
        </div>
      )}
    </div>
  );
}
