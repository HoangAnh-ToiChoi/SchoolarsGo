/** BƯỚC 3 (bậc học) — Bachelor, Master, PhD hoặc 'Any' khi bài nhận nhiều bậc / không rõ. */

// "master your skills" là động từ nên không tính. Chữ tiếng Việt không dùng \b được (\b chỉ hiểu chữ không dấu)
const DEGREE_PATTERNS = {
  Bachelor: /\b(?:bachelor'?s?|undergraduate|undergrad|BSc)\b|\bB\.(?:A|Sc)\b|cử nhân|bậc đại học/i,
  Master: /\bmaster(?:'s|s)?\b(?!\s+(?:your|the|new|this|these|their|an?)\b)|\b(?:MSc|MBA)\b|\bM\.(?:A|Sc)\b|thạc s[ĩỹ]/i,
  PhD: /\b(?:ph\.?d\.?|doctoral|doctorate|D\.?Phil)\b|tiến s[ĩỹ]/i,
};
// Gợi ý yếu: "postgraduate" có thể gồm cả PhD, chỉ tính là Master khi bài không nói gì rõ hơn
const WEAK_MASTER = /\b(?:postgraduate|graduate\s+(?:programmes?|programs?|degrees?|studies))\b/i;
// "must hold a bachelor's degree" là điều kiện đầu vào, không phải bậc được cấp
const REQUIRED_DEGREE = /\b(?:hold|holding|possess|need|requires?|required|requirements?|must\s+have|completed|obtained|earned)\b[^.\n;]{0,60}?\b(?:an?|their|your)\s+[^.\n;]{0,40}?\b(?:bachelor|undergraduate|master|msc|graduate)[^.\n;]{0,60}/gi;
const BODY_CHARS = 1500;

const degreesIn = (text) => Object.keys(DEGREE_PATTERNS).filter((name) => DEGREE_PATTERNS[name].test(text));

/**
 * Ưu tiên gợi ý từ chuyên mục, rồi tiêu đề, rồi đầu bài. Nhiều bậc khác nhau → 'Any' và degreeMultiple
 * (đã biết là nhiều bậc nên không hỏi AI: AI hay chọn đại một bậc).
 * degreeSource lưu xuống DB: gợi ý chỉ loại học bổng theo bậc khi nguồn đủ tin (đầu bài chỉ là đoán).
 */
function findDegree(post) {
  const body = post.contentText.slice(0, BODY_CHARS).replace(REQUIRED_DEGREE, ' ');
  const signals = post.signals.filter((signal) => signal.startsWith('degree:'));
  const isWeakMaster = WEAK_MASTER.test(`${post.title}\n${body}`);
  const candidates = [
    ['category', signals.map((signal) => signal.slice('degree:'.length))],
    ['title', degreesIn(post.title)],
    ['body', degreesIn(body)],
    ['body', isWeakMaster ? ['Master'] : []],
  ];

  const [source, found] = candidates.find(([, list]) => list.length > 0) ?? [null, []];
  const degrees = [...new Set(found)];
  if (degrees.length !== 1) return { degree: 'Any', degreeKnown: false, degreeSource: null, degreeMultiple: degrees.length > 1 };
  return { degree: degrees[0], degreeKnown: true, degreeSource: source, degreeMultiple: false };
}

export { degreesIn, findDegree };
