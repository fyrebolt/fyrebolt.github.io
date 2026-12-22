/**
 * Gives the keyboard to a page with nothing on it picked out. That means the part
 * that scrolls, so that Space, Page Down and the arrows do what they do anywhere
 * else. Of two side by side it is the second: the first is a list of the others.
 */
export function focusPage(el: HTMLElement) {
  const scrollers = [...el.querySelectorAll<HTMLElement>('.shell-scroll')];
  const page = scrollers.filter((s) => !s.closest('[inert]')).at(-1);
  (page ?? el).focus({ preventScroll: true });
}
