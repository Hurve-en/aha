import { loginFailureText, type LoginFailure } from '../../session';

const WHAT_TO_DO: Record<LoginFailure['kind'], string> = {
  offline: 'Connect to the internet, then try again.',
  unreachable: 'Check your internet, then try again.',
  timeout: 'It took too long. Try again.',
  server: 'Something went wrong on our side. Try again.',
  phone_storage: "Your phone's secure storage didn't work. Try again.",
  invalid_email: 'Check the address, then try again.',
  wrong_code: 'Only the newest code works.',
  code_just_sent: 'Wait a minute, then ask for a new code.',
  too_many_tries: 'Wait 5 minutes, then ask for a new code.',
};

/** For the box above the field. `isSaving` is false when somebody only logs in, because then no plan is kept. */
export function loginErrorText(failure: LoginFailure, whatFailed: string, isSaving: boolean): { title: string; body: string } {
  const { title } = loginFailureText(failure, whatFailed);
  return { title, body: isSaving ? `${WHAT_TO_DO[failure.kind]} Your plan is kept on this phone.` : WHAT_TO_DO[failure.kind] };
}
