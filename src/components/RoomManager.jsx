import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { LayoutGrid, Plus, ChevronRight, Loader2 } from 'lucide-react';

export default function RoomManager({ user, currentRoomId, onRoomSelect }) {
  const [rooms, setRooms] = useState([]);
  const [newRoomName, setNewRoomName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('rooms')
      .select('*')
      .order('created_at', { ascending: false });
    setRooms(data || []);
    setIsLoading(false);
  };

  const createRoom = async (e) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    setIsLoading(true);

    const { data, error } = await supabase
      .from('rooms')
      .insert({ 
        name: newRoomName.trim(), 
        created_by: user.id 
      })
      .select()
      .single();

    if (data) {
      setNewRoomName('');
      setIsCreating(false);
      fetchRooms();
      onRoomSelect(data.id);
    }
    setIsLoading(false);
  };

  return (
    <div className="room-manager glass-panel">
      <div className="panel-header">
        <LayoutGrid size={20} className="icon-blue" />
        <h3>LOBBY</h3>
        <button className="add-room-btn" onClick={() => setIsCreating(!isCreating)}>
          <Plus size={18} />
        </button>
      </div>

      {isCreating && (
        <form className="room-create" onSubmit={createRoom}>
          <input
            type="text"
            placeholder="Emri i dhomës..."
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            autoFocus
          />
          <button type="submit" disabled={isLoading}>
            KRIJO
          </button>
        </form>
      )}

      <div className="room-list">
        {isLoading && <Loader2 className="spin centered" />}
        
        <div 
          className={`room-item ${!currentRoomId ? 'active' : ''}`}
          onClick={() => onRoomSelect(null)}
        >
          <div className="room-info">
            <span className="room-name">Global Albania</span>
            <span className="room-meta">Harta kryesore</span>
          </div>
          <ChevronRight size={16} />
        </div>

        {rooms.map((room) => (
          <div 
            key={room.id}
            className={`room-item ${currentRoomId === room.id ? 'active' : ''}`}
            onClick={() => onRoomSelect(room.id)}
          >
            <div className="room-info">
              <span className="room-name">{room.name}</span>
              <span className="room-meta">Krijuar Kohët E Fundit</span>
            </div>
            <ChevronRight size={16} />
          </div>
        ))}
      </div>
    </div>
  );
}
