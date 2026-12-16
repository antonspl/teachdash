// `Character.isWhitespace` of Java, which `String.isBlank` uses (item-matching R2): U+0009 to
// U+000D, U+001C to U+0020, U+1680, U+2000 to U+2006, U+2008 to U+200A, U+2028, U+2029, U+205F
// and U+3000. U+00A0, U+2007, U+202F and U+FEFF are not whitespace there, and JavaScript
// `trim()` differs at both ends of this set, so it is not used.
function isWhitespace(code: number): boolean {
  return (
    (code >= 0x09 && code <= 0x0d) ||
    (code >= 0x1c && code <= 0x20) ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x2006) ||
    (code >= 0x2008 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x205f ||
    code === 0x3000
  )
}

// `String.isBlank`: every character is whitespace (the empty text is blank).
export function isBlank(text: string): boolean {
  for (let at = 0; at < text.length; at += 1) {
    if (!isWhitespace(text.charCodeAt(at))) return false
  }
  return true
}
