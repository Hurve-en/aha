import type { PlanView } from '@aha/api';

import type { SheetProps } from '../../components';

export type FriendAnswersProps = {
  plan: PlanView;
  /** "Can't come", and its undo. The saved plan's screen sends it, because it makes one change at a time. */
  onAttendance: (friendId: string, cannotCome: boolean) => void;
  /** The friend whose change is being sent. */
  savingFriendId: string | null;
  error: SheetProps['error'];
  onClose: () => void;
};

/** The sheet with every friend's answers. Empty until its screens are approved. */
export function FriendAnswers(_props: FriendAnswersProps) {
  return null;
}
