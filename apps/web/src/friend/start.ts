import { createFriendApi } from './api.ts';
import { drawQuestion, drawScreen, update, updateContent, type Action } from './draw.ts';
import { createFriendPage } from './friendPage.ts';
import { createSavedAnswers } from './savedAnswers.ts';

const root = document.getElementById('friend')!;
const dialog = document.querySelector('dialog')!;

const page = createFriendPage({
  // Browsers don't send the part after # to anyone.
  token: location.hash.slice(1),
  api: createFriendApi({
    url: import.meta.env.PUBLIC_SUPABASE_URL ?? '',
    key: import.meta.env.PUBLIC_SUPABASE_KEY ?? '',
    fetch: (...request) => fetch(...request),
    isOnline: () => navigator.onLine,
  }),
  saved: createSavedAnswers(() => localStorage),
  onChange: draw,
});

let shown = 'loading';

function draw() {
  const view = page.view();
  const next = drawScreen(view);
  const current = root.firstElementChild;
  if (current && view.screen === shown) update(current, next);
  else {
    root.replaceChildren(next);
    scrollTo(0, 0);
  }

  updateContent(dialog, drawQuestion(view));
  if (view.question && !dialog.open) dialog.showModal();
  if (!view.question && dialog.open) dialog.close();

  // After the dialog, because closing it gives the focus back to its button.
  if (view.screen !== shown) root.querySelector('h1')?.focus({ preventScroll: true });
  shown = view.screen;
}

function answer(placeId: string, tapped: 'works' | 'not_this') {
  page.answer(placeId, page.view().answers.places[placeId] === tapped ? 'clear' : tapped);
}

const actions: Record<Action, (id: string) => unknown> = {
  open: page.open,
  pick: page.pickName,
  'change-name': page.changeName,
  works: (id) => answer(id, 'works'),
  not_this: (id) => answer(id, 'not_this'),
  'send-again': page.sendAgain,
  'can-come': page.canCome,
  'ask-cannot-come': () => page.ask('cannot_come'),
  'cannot-come': page.confirmCannotCome,
  'ask-delete': () => page.ask('delete'),
  delete: page.confirmDelete,
  'close-question': page.closeQuestion,
  'back-to-plan': page.backToPlan,
};

document.addEventListener('click', ({ target }) => {
  const button = target instanceof Element ? target.closest<HTMLElement>('[data-do]') : null;
  if (button) actions[button.dataset.do as Action](button.dataset.id ?? '');
  // The dialog itself is only hit beside its sheet.
  else if (target === dialog) page.closeQuestion();
});
// Escape. The page decides whether it may close.
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  page.closeQuestion();
});
// The check in the bar hops only after the first save.
root.addEventListener('animationend', ({ target }) => {
  if (target instanceof Element && target.closest('.bar')) root.classList.add('has-hopped');
});
// Another link opened in this tab changes only the part after #, so the browser wouldn't load the page again.
addEventListener('hashchange', () => location.reload());

void page.open();
