import {
  parseAmount,
  normalizeDigits,
} from '../../../packages/shared/src/money';
export function parseSmart(raw: string) {
  return raw
    .trim()
    .split(/\s+(?:আর|এবং|and)\s+|[;\n]+/iu)
    .filter(Boolean)
    .slice(0, 20)
    .map((part) => {
      const text = normalizeDigits(part);
      const matches = [
        ...text.matchAll(/(?:৳\s*)?(\d+(?:,\d+)*(?:\.\d+)?)(?![\d.])/g),
      ];
      let amount = '';
      const future = /tomorrow|will |আগামী|করব|দেব|পাব/iu.test(text);
      const scaled =
        /হাজার|লাখ|কোটি|শত|শো|thousand|million|lakh|crore|\d\s*k\b/iu.test(
          text,
        );
      if (matches.length === 1 && !future && !scaled)
        try {
          amount = parseAmount(matches[0]![1]!).toString();
        } catch {}
      const complex = /transfer|loan|borrow|lend|ধার|ঋণ|স্থানান্তর|পাঠিয়/iu.test(
        text,
      );
      const intent =
        complex || future
          ? ''
          : /income|salary|earned|received|বেতন|আয়|পেয়েছি|বিক্রয়/iu.test(text)
            ? 'income'
            : /expense|spent|paid|খরচ|দিয়েছি|ভাড়া|নাস্তা/iu.test(text)
              ? 'expense'
              : '';
      return { note: part.trim().slice(0, 1000), amount, intent };
    });
}
