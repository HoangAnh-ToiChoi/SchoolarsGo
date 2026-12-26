import LiftFooter from '~/pages/landing/components/liftFooter';
import LiftItem from '~/pages/landing/components/liftItem';
import LiftReveal from '~/pages/landing/components/liftReveal';
import ScreenText from '~/pages/landing/components/screenText';
import { DEMO_CHAT } from '~/pages/landing/constants';
import { TONE_CLASS } from '~/utils/palette';

function Suggestion({ item }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-tile border border-line bg-white p-3 shadow-tile">
      <span className="truncate text-ui font-bold text-heading">{item.title}</span>
      <span className="text-label text-fg-muted">{item.meta}</span>
      <span className="flex items-center gap-1.5 text-label font-semibold text-heading">
        <span aria-hidden="true" className={`size-1.5 rounded-pill ${TONE_CLASS[item.tone].dot}`} />
        {item.deadline}
      </span>
    </div>
  );
}

// Màn 5 (cuối): một lượt hỏi đáp AI mẫu bên trái, lời mời tạo tài khoản bên phải, chân trang trong suốt ở đáy
export default function ScreenAsk() {
  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto grid min-h-0 w-full max-w-2xl flex-1 grid-cols-1 content-center items-center gap-5 px-5 py-4 pr-11 md:px-10 md:pr-14 lg:max-w-content lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pr-14 xl:gap-12 xl:px-8">
        {/* Cả khung chat là một mảng bay. Trước đây chỉ nội dung bên trong bay còn khung viền đứng yên:
            khung hiện ngay lúc đổi màn và che các mảng của màn trước đang bay đi. Bong bóng bên trong hiện lần lượt */}
        <LiftItem order={3} className="order-2 flex min-w-0 flex-col gap-3 rounded-panel border border-line bg-white p-4 shadow-tile lg:order-1 lg:p-5" aria-label="Hỏi đáp AI (minh họa)">
          <div className="flex items-center gap-2 text-label font-bold text-heading">
            <span aria-hidden="true" className="size-2 rounded-pill bg-open-fg" />
            Hỏi AI về học bổng
          </div>
          <LiftReveal after={3} step={0} className="max-w-[85%] self-end rounded-tile rounded-br-md bg-heading px-4 py-3 text-ui text-white">
            {DEMO_CHAT.question}
          </LiftReveal>
          <LiftReveal after={3} step={3} className="max-w-[92%] rounded-tile rounded-bl-md bg-canvas px-4 py-3 text-ui text-heading">
            {DEMO_CHAT.answerLead} <b>{DEMO_CHAT.answerFirst}</b> {DEMO_CHAT.answerMiddle} <b>{DEMO_CHAT.answerSecond}</b>
            {DEMO_CHAT.answerTail}
          </LiftReveal>
          <LiftReveal after={3} step={6} className="hidden gap-3 sm:flex">
            {DEMO_CHAT.suggestions.map((item) => <Suggestion key={item.title} item={item} />)}
          </LiftReveal>
          <div aria-hidden="true" className="hidden h-control sm:flex items-center rounded-input border border-line px-3 text-ui text-fg-muted">
            Hỏi tiếp…
            <span className="ml-auto rounded-pill bg-brand-600 px-3 py-1 text-label font-semibold text-white">Gửi</span>
          </div>
        </LiftItem>

        <div className="order-1 lg:order-2">
          <ScreenText id="hoi-ai" size="lg" />
        </div>
      </div>
      <LiftItem order={8} className="hidden lg:block">
        <LiftFooter />
      </LiftItem>
    </div>
  );
}
