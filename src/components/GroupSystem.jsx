import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { Shield, Plus, UserPlus, LogOut, Loader2 } from 'lucide-react';

export default function GroupSystem({ user, onGroupUpdate }) {
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      fetchUserGroup();
    }
  }, [user]);

  const fetchUserGroup = async () => {
    setIsLoading(true);
    // Find groups where user is a member
    const { data: membership, error: memError } = await supabase
      .from('group_members')
      .select('group_id')
      .eq('user_id', user.id)
      .single();

    if (membership) {
      const { data: groupData } = await supabase
        .from('groups')
        .select('*')
        .eq('id', membership.group_id)
        .single();
      
      if (groupData) {
        setGroup(groupData);
        fetchMembers(groupData.id);
        onGroupUpdate?.(groupData);
      }
    } else {
      setGroup(null);
      setMembers([]);
      onGroupUpdate?.(null);
    }
    setIsLoading(false);
  };

  const fetchMembers = async (groupId) => {
    const { data } = await supabase
      .from('group_members')
      .select('users(username, color)')
      .eq('group_id', groupId);
    setMembers(data?.map(m => m.users) || []);
  };

  const createGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setIsLoading(true);

    const { data: newGroup, error: groupError } = await supabase
      .from('groups')
      .insert({ name: newGroupName.trim(), leader_id: user.id })
      .select()
      .single();

    if (newGroup) {
      await supabase.from('group_members').insert({
        user_id: user.id,
        group_id: newGroup.id
      });
      setNewGroupName('');
      fetchUserGroup();
    }
    setIsLoading(false);
  };

  const leaveGroup = async () => {
    if (!group) return;
    setIsLoading(true);
    await supabase
      .from('group_members')
      .delete()
      .eq('user_id', user.id)
      .eq('group_id', group.id);
    
    // If leader leaves, maybe delete group or transfer leadership (simplified: just leave)
    fetchUserGroup();
    setIsLoading(false);
  };

  if (isLoading && !group) return <div className="group-loading"><Loader2 className="spin" /></div>;

  return (
    <div className="group-system glass-panel">
      <div className="panel-header">
        <Shield size={20} className="icon-blue" />
        <h3>GRUPI</h3>
      </div>

      {group ? (
        <div className="group-info">
          <div className="group-name">
            <strong>{group.name}</strong>
            <button className="leave-btn" onClick={leaveGroup} title="Dil nga grupi">
              <LogOut size={16} />
            </button>
          </div>
          <div className="member-list">
            <p className="label">Anëtarët ({members.length})</p>
            <ul>
              {members.map((m, idx) => (
                <li key={idx}>
                  <div className="member-dot" style={{ backgroundColor: m.color }} />
                  <span>{m.username}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <form className="group-create" onSubmit={createGroup}>
          <input
            type="text"
            placeholder="Emri i grupit të ri..."
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
          />
          <button type="submit" disabled={isLoading}>
            <Plus size={18} /> KRIJO
          </button>
        </form>
      )}
    </div>
  );
}
