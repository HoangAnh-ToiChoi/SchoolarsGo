import ConfirmDialog from '~/components/confirmDialog';
import DataTable from '~/components/dataTable';
import ListToolbar from '~/components/listToolbar';
import PageTitle from '~/components/pageTitle';
import { useAdminList } from '~/hooks/useAdminList';
import { useListFilters } from '~/hooks/useListFilters';
import { useMe } from '~/hooks/useSession';
import UserCard from '~/pages/users/components/userCard';
import UserRow from '~/pages/users/components/userRow';
import { USER_COLUMNS, USER_SELECTS } from '~/pages/users/constants';
import { useUserActions } from '~/pages/users/hooks';

export default function UsersPage() {
  const { filters, setPage, toolbarProps } = useListFilters();
  const { items, tableProps } = useAdminList('users', filters);
  const { data: me } = useMe();
  const { dialogProps, ...actions } = useUserActions();

  return (
    <>
      <PageTitle title="Người dùng" total={tableProps.meta.total} unit="tài khoản" />
      <ListToolbar searchLabel="Tìm theo email hoặc tên" selects={USER_SELECTS} {...toolbarProps} />
      <DataTable
        columns={USER_COLUMNS}
        caption="Danh sách người dùng"
        emptyText="Không tìm thấy người dùng nào"
        setPage={setPage}
        mobileCards={items.map((user) => <UserCard key={user.id} user={user} isSelf={user.id === me?.id} actions={actions} />)}
        {...tableProps}
      >
        {items.map((user) => <UserRow key={user.id} user={user} isSelf={user.id === me?.id} actions={actions} />)}
      </DataTable>
      <ConfirmDialog {...dialogProps} />
    </>
  );
}
