import { splitBoldText } from '~/pages/chat/helpers';

// Chữ trả lời dạng text thuần (giữ xuống dòng), chỉ hiểu **đậm**; không render HTML từ dữ liệu
export default function MessageText({ text }) {
  return (
    <p className="whitespace-pre-wrap break-words text-ui">
      {splitBoldText(text).map((part, i) => (part.bold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>))}
    </p>
  );
}
