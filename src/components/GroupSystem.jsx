import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { Shield, Plus, LogOut, Loader2 } from 'lucide-react';

export default function GroupSystem({ user, onGroupUpdate }) {
  const [group, setGroup] = useState(null);
  const [members, setMembers] = useState([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const localGroupKey = user ? `territory-group-${user.id}` : 'territory-group';

  const isMissingTableError = (error) => {
    return error?.code === 'PGRST205' || error?.message?.includes("Could not find the table");
  };

  const loadLocalGroup = () => {
    try {
      return JSON.parse(localStorage.getItem(localGroupKey) || 'null');
    } catch {
      return null;
    }
  };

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

    if (isMissingTableError(memError)) {
      const localGroup = loadLocalGroup();
      setGroup(localGroup);
      setMembers(localGroup ? [{ username: user.username, color: user.color }] : []);
      onGroupUpdate?.(localGroup);
      setIsLoading(false);
      return;
    }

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
    e?.preventDefault();
    const groupName = newGroupName.trim();
    if (!groupName || !user || isLoading) return;
    setIsLoading(true);
    setErrorMessage('');

    const { data: newGroup, error: groupError } = await supabase
      .from('groups')
      .insert({ name: groupName, leader_id: user.id })
      .select()
      .single();

    if (isMissingTableError(groupError)) {
      const localGroup = {
        id: `local-${user.id}`,
        name: groupName,
        leader_id: user.id,
        created_at: new Date().toISOString(),
      };
      localStorage.setItem(localGroupKey, JSON.stringify(localGroup));
      setNewGroupName('');
      setGroup(localGroup);
      setMembers([{ username: user.username, color: user.color }]);
      onGroupUpdate?.(localGroup);
      setIsLoading(false);
      return;
    }

    if (groupError || !newGroup) {
      setErrorMessage(groupError?.message || 'Grupi nuk u krijua.');
      setIsLoading(false);
      return;
    }

    const { error: memberError } = await supabase.from('group_members').insert({
        user_id: user.id,
        group_id: newGroup.id
      });

    if (memberError) {
      setErrorMessage(memberError.message || 'Grupi u krijua, por nuk u shtove si anetar.');
    } else {
      setNewGroupName('');
      setGroup(newGroup);
      setMembers([{ username: user.username, color: user.color }]);
      onGroupUpdate?.(newGroup);
    }

    setIsLoading(false);
  };

  const handleGroupNameKeyDown = (e) => {
    if (e.key !== 'Enter') return;

    e.preventDefault();
    createGroup(e);
  };

  const leaveGroup = async () => {
    if (!group) return;
    setIsLoading(true);
    if (String(group.id).startsWith('local-')) {
      localStorage.removeItem(localGroupKey);
      setGroup(null);
      setMembers([]);
      onGroupUpdate?.(null);
      setIsLoading(false);
      return;
    }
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
            <button type="button" className="leave-btn" onClick={leaveGroup} title="Dil nga grupi">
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
            onKeyDown={handleGroupNameKeyDown}
          />
          <button
            type="submit"
            onClick={createGroup}
            disabled={isLoading || !newGroupName.trim()}
          >
            <Plus size={18} /> KRIJO
          </button>
          {errorMessage && <p className="group-error">{errorMessage}</p>}
        </form>
      )}
    </div>
  );
}
