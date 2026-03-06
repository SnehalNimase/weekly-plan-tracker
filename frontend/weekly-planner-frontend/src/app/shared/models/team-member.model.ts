/**
 * Matches the backend TeamMember model exactly:
 * { id: Guid (string), name: string, isActive: bool, isLead: bool }
 */
export interface TeamMember {
  id: string;          // Guid from backend
  name: string;
  isActive: boolean;
  isLead: boolean;     // true = Team Lead, false = regular member
  createdAt?: string;
}

/** Backend CreateTeamMemberDto only requires name. First member auto-becomes Lead. */
export interface CreateTeamMemberDto {
  name: string;
}

export interface UpdateTeamMemberDto {
  name?: string;
}
