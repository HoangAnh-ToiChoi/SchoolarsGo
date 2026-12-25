import PageTitle from '~/components/pageTitle';
import SlowLoading from '~/components/slowLoading';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import ChartPanel from '~/pages/dashboard/components/chartPanel';
import IngestionChart from '~/pages/dashboard/components/ingestionChart';
import RankChart from '~/pages/dashboard/components/rankChart';
import StatCards from '~/pages/dashboard/components/statCards';
import TrendChart from '~/pages/dashboard/components/trendChart';
import { formatCharts } from '~/pages/dashboard/helpers';
import { useCharts } from '~/pages/dashboard/hooks';

const toSeries = (name) => [{ key: 'value', name }];
const INGESTION_SERIES = [{ key: 'inserted', name: 'Thêm mới' }, { key: 'updated', name: 'Cập nhật' }];

export default function DashboardPage() {
  const query = useCharts();
  const isSlow = useSlowLoading(query.isLoading);
  const charts = query.data ? formatCharts(query.data) : {};

  return (
    <>
      <PageTitle title="Tổng quan" description="Số liệu theo giờ Việt Nam, tuần tính từ thứ Hai" />
      {isSlow && <div className="mb-4"><SlowLoading /></div>}
      <StatCards />

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartPanel title="Người dùng mới" note="Số tài khoản đăng ký mỗi tuần, 12 tuần gần nhất" query={query} rows={charts.users} series={toSeries('Người dùng mới')} emptyText="Chưa có ai đăng ký trong 12 tuần qua" className="lg:col-span-2">
          <TrendChart rows={charts.users} name="Người dùng mới" labelPrefix="Tuần từ " />
        </ChartPanel>
        <ChartPanel title="Đơn theo trạng thái" note="Mọi đơn sinh viên đang theo dõi" query={query} rows={charts.statuses} series={toSeries('Số đơn')} emptyText="Chưa có đơn ứng tuyển nào">
          <RankChart rows={charts.statuses} name="Số đơn" />
        </ChartPanel>
        <ChartPanel title="Học bổng theo quốc gia" note="Chỉ tính học bổng còn hạn" query={query} rows={charts.countries} series={toSeries('Học bổng')} emptyText="Chưa có học bổng nào còn hạn">
          <RankChart rows={charts.countries} name="Học bổng" />
        </ChartPanel>
        <ChartPanel title="Lượt xem học bổng" note="30 ngày gần nhất, chỉ người đã đăng nhập, mỗi người một lượt mỗi học bổng mỗi ngày" query={query} rows={charts.views} series={toSeries('Lượt xem')} emptyText="Chưa có lượt xem nào trong 30 ngày qua">
          <TrendChart rows={charts.views} name="Lượt xem" labelPrefix="Ngày " />
        </ChartPanel>
        <ChartPanel title="Kết quả kéo học bổng" note="Số học bổng mỗi tuần, 8 tuần gần nhất" query={query} rows={charts.ingestion} series={INGESTION_SERIES} emptyText="Chưa có lượt kéo nào ghi được học bổng">
          <IngestionChart rows={charts.ingestion} series={INGESTION_SERIES} />
        </ChartPanel>
      </div>
    </>
  );
}
