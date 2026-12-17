export function shareHref(sentence, pageUrl) {
  return `https://wa.me/?text=${encodeURIComponent(`${sentence} ${pageUrl}`)}`;
}
