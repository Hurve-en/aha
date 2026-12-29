import type { SharedPlan, SharedStop } from '@aha/api';

import type { View } from './friendPage.ts';
import { barWords, deleteFailure, NOTICES, openFailure, priceWords, startWords } from './words.ts';

/** What a button does, in `data-do`. `start.ts` runs it. */
export type Action =
  | 'open' | 'pick' | 'change-name' | 'works' | 'not_this' | 'send-again' | 'can-come' | 'ask-cannot-come'
  | 'cannot-come' | 'ask-delete' | 'delete' | 'close-question' | 'back-to-plan';

type Content = Node | string | false | null | Content[];

/** Text stays text: names come from people. */
function make(tag: string, attributes: Record<string, string | boolean>, ...content: Content[]): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...content.flat(Infinity as 1).filter((one): one is Node | string => Boolean(one)));
  return element;
}

/** A drawing or a link that `r.astro` keeps ready in a template. */
function copy(id: string): DocumentFragment {
  const template = document.getElementById(id);
  if (!(template instanceof HTMLTemplateElement)) throw new Error(`No template "${id}"`);
  return document.importNode(template.content, true);
}

function button(label: Content, action: Action, attributes: Record<string, string | boolean> = {}) {
  return make('button', { type: 'button', class: 'button', 'data-do': action, ...attributes }, label);
}
const link = (label: string, action: Action) => button(label, action, { class: 'link' });
const title = (words: string) => make('h1', { tabindex: '-1' }, words);
const when = (plan: SharedPlan) => make('p', { class: 'name' }, startWords(plan.starts_at));
const notice = (view: View) => view.notice && make('p', { class: 'strip', role: 'status' }, NOTICES[view.notice]);
const error = ({ title: words, body }: { title: string; body: string }) =>
  make('div', { class: 'error', role: 'alert' }, make('p', { class: 'name' }, words), make('p', { class: 'support' }, body));

const top = (...right: Content[]) => make('header', { class: 'top' }, make('p', { class: 'wordmark' }, 'AHA'), make('div', { class: 'row' }, ...right));

export function drawScreen(view: View): HTMLElement {
  const { plan } = view;
  switch (view.screen) {
    case 'loading':
      return make('main', { class: 'loading' }, copy('hopping'), title('Opening the plan'));
    case 'expired':
      return message('This link has expired');
    case 'deleted':
      return message('Your data is deleted', make('p', {}, 'This plan no longer has your name, area or answers.'));
    case 'names':
      return plan ? names(view, plan) : nothing();
    case 'whose':
      return plan ? whose(plan) : nothing();
    case 'answers':
      return plan ? answers(view, plan) : nothing();
    case 'closed':
      return plan ? closed(view, plan) : nothing();
    case 'failed': {
      const { title: words, body } = openFailure(view.failure);
      return make('main', {}, message(words, make('p', {}, body)), make('div', { class: 'sheet' }, button('Try again', 'open')));
    }
  }
}

function nothing(): never {
  throw new Error('This screen needs a plan');
}

const message = (words: string, ...more: Content[]) =>
  make('main', { class: 'message' }, top(), make('div', { class: 'head' }, copy('sleeping'), title(words), ...more));

const nameButtons = ({ friends }: SharedPlan) =>
  friends.length === 0
    ? make('p', {}, 'No names are left in this plan.')
    : make(
        'div',
        { class: 'names' },
        friends.map(({ id, name }) => button(name, 'pick', { 'data-id': id, class: name.length > 16 ? 'pick wide' : 'pick' })),
      );

const names = (view: View, plan: SharedPlan) =>
  make(
    'main',
    {},
    top(),
    make('div', { class: 'head' }, title(`Help ${plan.organizer_name} pick where to go`), when(plan)),
    copy('standing'),
    make(
      'div',
      { class: 'sheet' },
      notice(view),
      plan.friends.length > 0 && make('h2', {}, 'Tap your name to start'),
      nameButtons(plan),
      make('p', { class: 'sees support' }, plan.friends.length > 0 && make('span', {}, `${plan.organizer_name} sees your answers.`), copy('privacy')),
    ),
  );

const whose = (plan: SharedPlan) =>
  make(
    'main',
    {},
    top(),
    make('div', { class: 'head' }, title('Delete whose data?')),
    make('div', { class: 'sheet grows' }, plan.friends.length > 0 && make('h2', {}, 'Tap your name'), nameButtons(plan), button('Go back', 'back-to-plan', { class: 'button second' })),
  );

function answers(view: View, plan: SharedPlan) {
  const { cannotCome } = view.answers;
  const hasSeveralStops = plan.outings.some(({ stops }) => stops.length > 1);
  const bar = barWords(view);
  return make(
    'main',
    {},
    top(make('span', { class: 'name' }, view.friend?.name ?? ''), link('Not you?', 'change-name')),
    make(
      'div',
      { class: 'head' },
      title(cannotCome ? "You said you can't come" : 'Which places work for you?'),
      make(
        'div',
        { class: 'when' },
        when(plan),
        cannotCome
          ? button('I can come after all', 'can-come', { class: 'button small second' })
          : button("I can't come", 'ask-cannot-come', { class: 'button small light' }),
      ),
    ),
    make(
      'div',
      { class: 'list' },
      hasSeveralStops && make('p', { class: 'support' }, 'Each card is one outing.'),
      plan.outings.length === 0 && make('p', { class: 'support' }, 'There are no places in this plan right now.'),
      plan.outings.map(({ stops }) =>
        make('section', { class: 'card' }, stops.map((stop) => make('div', { class: `stop ${stop.category}` }, place(stop), choices(stop, view)))),
      ),
      plan.outings.length > 0 && prices(),
      view.mayHaveAnswered &&
        make(
          'div',
          { class: 'before' },
          make(
            'p',
            { class: 'support' },
            "If you answered before, your answers are still saved. A tap changes only that place. If you said you can't come, that stays too.",
          ),
          !cannotCome && button('I can come after all', 'can-come', { class: 'button small second' }),
        ),
      last(plan.outings.length > 0),
    ),
    make(
      'div',
      { class: bar.isFailed ? 'bar failed' : 'bar' },
      make('p', { role: 'status' }, bar.isSaved ? copy('yes') : null, bar.text),
      bar.isFailed ? button('Try again', 'send-again', { class: 'button small' }) : null,
    ),
  );
}

const place = (stop: SharedStop, number?: number) =>
  make(
    'div',
    { class: 'place' },
    copy(stop.category),
    make(
      'div',
      {},
      make('h2', { class: 'name' }, number ? `${number}. ${stop.name}` : stop.name),
      make('p', { class: 'support' }, `${stop.municipality} · ${priceWords(stop)}`),
    ),
  );

function choices(stop: SharedStop, { answers: { places, cannotCome } }: View) {
  const choice = (answer: 'works' | 'not_this', words: string, icon: string) =>
    button([copy(icon), words], answer, {
      class: 'choice',
      'data-id': stop.id,
      'aria-pressed': String(places[stop.id] === answer),
      'aria-label': `${words}, ${stop.name}`,
      disabled: cannotCome,
    });
  return make('div', { class: 'choices' }, choice('works', 'Works for me', 'yes'), choice('not_this', 'Not this place', 'no'));
}

const prices = () => make('p', { class: 'support' }, 'Prices are per person. Fares not included.');

/** OpenStreetMap asks for the credit wherever its places are shown. */
const last = (hasPlaces: boolean) =>
  make('footer', {}, hasPlaces && copy('credit'), make('div', { class: 'row' }, copy('privacy'), link('Delete my data', 'ask-delete')));

function closed(view: View, plan: SharedPlan) {
  const stops = plan.final_stops;
  if (!stops) {
    return message(
      'This plan is closed',
      make('p', {}, `Ask ${plan.organizer_name} where you're going.`),
      notice(view),
      last(false),
    );
  }
  return make(
    'main',
    {},
    top(),
    make('div', { class: 'head' }, title('The outing is final'), when(plan)),
    copy('standing'),
    make(
      'div',
      { class: 'list' },
      notice(view),
      make(
        'section',
        { class: 'card' },
        stops.map((stop, index) => make('div', { class: `stop ${stop.category}` }, place(stop, stops.length > 1 ? index + 1 : undefined))),
      ),
      prices(),
      last(true),
    ),
  );
}

export function drawQuestion({ question, plan }: View): Node[] {
  if (!question || !plan) return [];
  const heading = (words: string) => make('h2', { id: 'question', tabindex: '-1', autofocus: true }, words);
  if (question.about === 'cannot_come') {
    return [
      heading(`Tell ${plan.organizer_name} you can't come?`),
      make('p', {}, 'You can change this while the plan is open.'),
      button("I can't come", 'cannot-come'),
      button('Go back', 'close-question', { class: 'button second' }),
    ];
  }
  const { friend, failure, isBusy } = question;
  return [
    heading(`Delete ${friend.name}'s data?`),
    make('p', {}, "The name, area and answers are removed from this plan. This can't be undone."),
    ...(failure ? [error(deleteFailure(failure))] : []),
    button(isBusy ? 'Deleting' : 'Delete my data', 'delete', { class: 'button delete', 'aria-disabled': String(isBusy) }),
    ...(isBusy ? [] : [button('Keep it', 'close-question', { class: 'button second' })]),
  ];
}

/** Makes `from` look like `to` and keeps the elements that are already there, so the focus and a screen reader stay where they are. */
export function update(from: Element, to: Element) {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of to.attributes) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  updateContent(from, [...to.childNodes]);
}

export function updateContent(from: Element, next: Node[]) {
  for (const extra of [...from.childNodes].slice(next.length)) extra.remove();
  next.forEach((node, index) => {
    const current = from.childNodes[index];
    if (!current) from.append(node);
    else if (current.nodeName !== node.nodeName) current.replaceWith(node);
    else if (current instanceof Element && node instanceof Element) update(current, node);
    else if (current.nodeValue !== node.nodeValue) current.nodeValue = node.nodeValue;
  });
}
