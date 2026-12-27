// Từ vựng chuẩn của bảng scholarships (nước, mức tài trợ, bậc học). utils/scholarship/scholarshipVocabulary.js quy mọi cách viết về đây.
// Giá trị chuẩn = giá trị lưu trong DB, bộ lọc trang chủ và theo dõi bộ lọc so bằng đúng chữ này.

// Tên nước chuẩn và cách viết tiếng Anh. Bí danh tiếng Anh còn dùng để dò tên nước trong bài kéo về (ingestion/countries.js)
const COUNTRY_ALIASES = Object.freeze({
  'United Kingdom': ['united kingdom', 'uk', 'u.k.', 'britain', 'great britain', 'england', 'scotland', 'wales'],
  'United States': ['united states', 'usa', 'u.s.a.', 'u.s.', 'america', 'united states of america'],
  Canada: ['canada'],
  Australia: ['australia'],
  'New Zealand': ['new zealand'],
  Germany: ['germany'],
  France: ['france'],
  Netherlands: ['netherlands', 'the netherlands', 'holland'],
  Belgium: ['belgium'],
  Switzerland: ['switzerland'],
  Austria: ['austria'],
  Sweden: ['sweden'],
  Norway: ['norway'],
  Denmark: ['denmark'],
  Finland: ['finland'],
  Ireland: ['ireland'],
  Italy: ['italy'],
  Spain: ['spain'],
  Portugal: ['portugal'],
  Poland: ['poland'],
  Hungary: ['hungary'],
  'Czech Republic': ['czech republic', 'czechia'],
  Russia: ['russia'],
  Turkey: ['turkey', 'türkiye', 'turkiye'],
  Japan: ['japan'],
  China: ['china'],
  'South Korea': ['south korea', 'korea'],
  Taiwan: ['taiwan'],
  'Hong Kong': ['hong kong'],
  Singapore: ['singapore'],
  Malaysia: ['malaysia'],
  Thailand: ['thailand'],
  Indonesia: ['indonesia'],
  Philippines: ['philippines'],
  Vietnam: ['vietnam', 'viet nam'],
  India: ['india'],
  Brunei: ['brunei'],
  'United Arab Emirates': ['united arab emirates', 'uae'],
  Qatar: ['qatar'],
  'Saudi Arabia': ['saudi arabia'],
  Egypt: ['egypt'],
  'South Africa': ['south africa'],
  Brazil: ['brazil'],
  Mexico: ['mexico'],
});

// Cách viết chỉ so nguyên cả chuỗi (hồ sơ, form admin, bộ lọc), không dò trong bài:
// "us", "anh", "my", "duc" đứng giữa câu thường là từ khác ("contact us", đại từ "anh"), không phải tên nước
const COUNTRY_EXACT_ALIASES = Object.freeze({
  'United Kingdom': ['anh', 'anh quốc', 'vương quốc anh', 'nước anh'],
  'United States': ['us', 'mỹ', 'hoa kỳ', 'nước mỹ'],
  'New Zealand': ['nz'],
  Canada: ['ca na đa'],
  Australia: ['úc', 'nước úc'],
  Germany: ['đức', 'nước đức'],
  France: ['pháp', 'nước pháp'],
  Netherlands: ['hà lan'],
  Belgium: ['bỉ'],
  Switzerland: ['thụy sĩ', 'thuỵ sĩ'],
  Sweden: ['thụy điển', 'thuỵ điển'],
  Norway: ['na uy'],
  Denmark: ['đan mạch'],
  Finland: ['phần lan'],
  Italy: ['ý', 'italia'],
  Spain: ['tây ban nha'],
  Russia: ['nga'],
  Turkey: ['thổ nhĩ kỳ'],
  Japan: ['nhật', 'nhật bản'],
  China: ['trung quốc'],
  'South Korea': ['hàn', 'hàn quốc'],
  Taiwan: ['đài loan'],
  'Hong Kong': ['hồng kông'],
  Malaysia: ['mã lai'],
  Thailand: ['thái lan'],
  Philippines: ['phi líp pin', 'philippin'],
  Vietnam: ['việt nam'],
  India: ['ấn độ'],
});

// "Trong nước" = học bổng tại Việt Nam (tên chuẩn 'Vietnam'). Cách viết có thể còn trong dữ liệu cũ, so không phân biệt hoa thường
const DOMESTIC_COUNTRY_SPELLINGS = Object.freeze(['Vietnam', 'Viet Nam', 'Việt Nam']);

// Mức tài trợ chuẩn (khớp enum bộ lọc ở validations/scholarship/scholarship.validation.js) và các cách viết của nó
const COVERAGE_ALIASES = Object.freeze({
  Full: ['full', 'fully funded', 'full funding', 'full scholarship', 'toàn phần', 'toàn phần (full)'],
  Partial: ['partial', 'partially funded', 'partial funding', 'partial scholarship', 'bán phần', 'bán phần (partial)'],
  Tuition: ['tuition', 'tuition only', 'tuition waiver', 'tuition fee waiver', 'học phí', 'miễn học phí', 'học phí (tuition)'],
  Stipend: ['stipend', 'living allowance', 'sinh hoạt phí', 'sinh hoạt phí (stipend)'],
  Accommodation: ['accommodation', 'housing', 'chỗ ở', 'chỗ ở (accommodation)'],
});
const COVERAGES = Object.freeze(Object.keys(COVERAGE_ALIASES));

// Học bổng nhận mọi bậc. Lọc / theo dõi bậc X thì vẫn hiện học bổng 'Any'; mong muốn 'Any' = không giới hạn bậc
const ANY_DEGREE = 'Any';
// Cột country khi bài nhận nhiều nước hoặc không tìm ra nước (cột NOT NULL)
const UNKNOWN_COUNTRY = 'International';

// Bậc học chuẩn (cột degree) và cách viết người dùng hay gõ vào ô tìm kiếm
const DEGREE_ALIASES = Object.freeze({
  Bachelor: ['bachelor', 'bachelors', 'undergraduate', 'cử nhân'],
  Master: ['master', 'masters', 'thạc sĩ', 'thạc sỹ', 'cao học'],
  PhD: ['phd', 'ph.d', 'doctorate', 'doctoral', 'tiến sĩ', 'tiến sỹ'],
});

// Cách viết bậc học chỉ tính khi cả ô tìm kiếm toàn là từ vựng: "đại học" một mình = cử nhân, "đại học tokyo" = tên trường
const DEGREE_WEAK_ALIASES = Object.freeze({
  Bachelor: ['đại học'],
});

// Từ đệm trong ô tìm kiếm, tên học bổng (tiếng Anh) không chứa: bỏ đi trước khi so tên
const SEARCH_STOPWORDS = Object.freeze(['học bổng', 'du học', 'scholarship', 'scholarships', 'tại', 'ở', 'sang', 'bậc', 'bằng']);

export {
  COUNTRY_ALIASES, COUNTRY_EXACT_ALIASES, DOMESTIC_COUNTRY_SPELLINGS,
  COVERAGE_ALIASES, COVERAGES, ANY_DEGREE, UNKNOWN_COUNTRY,
  DEGREE_ALIASES, DEGREE_WEAK_ALIASES, SEARCH_STOPWORDS,
};
