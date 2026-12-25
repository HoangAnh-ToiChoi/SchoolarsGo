import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ROUTES } from '~/utils/routes';
import { isNavTabActive, resolveNavPath } from '~/layouts/userLayout/helpers';

describe('isNavTabActive', () => {
  it('kích hoạt tab Khám phá trên trang chủ, /scholarships và trang chi tiết', () => {
    assert.equal(isNavTabActive('explore', { pathname: ROUTES.home }), true);
    assert.equal(isNavTabActive('explore', { pathname: ROUTES.scholarships }), true);
    assert.equal(isNavTabActive('explore', { pathname: '/scholarships/mext-2026' }), true);
    assert.equal(isNavTabActive('explore', { pathname: ROUTES.saved }), false);
  });

  it('phân biệt Tổng quan và Hồ sơ cho cả route /profile và query cũ ?tab=profile', () => {
    assert.equal(isNavTabActive('dashboard', { pathname: ROUTES.dashboard, search: '' }), true);
    assert.equal(isNavTabActive('profile', { pathname: ROUTES.dashboard, search: '' }), false);

    assert.equal(isNavTabActive('profile', { pathname: ROUTES.profile, search: '' }), true);
    assert.equal(isNavTabActive('profile', { pathname: ROUTES.profile, search: '?section=alerts' }), true);
    assert.equal(isNavTabActive('dashboard', { pathname: ROUTES.profile, search: '' }), false);

    assert.equal(isNavTabActive('dashboard', { pathname: ROUTES.dashboard, search: '?tab=profile' }), false);
    assert.equal(isNavTabActive('profile', { pathname: ROUTES.dashboard, search: '?tab=profile' }), true);
  });

  it('kích hoạt tab Đơn ứng tuyển cho cả danh sách và chi tiết đơn', () => {
    assert.equal(isNavTabActive('applications', { pathname: ROUTES.applications }), true);
    assert.equal(isNavTabActive('applications', { pathname: '/applications/app-1' }), true);
    assert.equal(isNavTabActive('applications', { pathname: ROUTES.deadlines }), false);
  });

  it('kích hoạt đúng các tab còn lại và trả false với id lạ', () => {
    assert.equal(isNavTabActive('recommend', { pathname: ROUTES.recommend }), true);
    assert.equal(isNavTabActive('saved', { pathname: ROUTES.saved }), true);
    assert.equal(isNavTabActive('deadlines', { pathname: ROUTES.deadlines }), true);
    assert.equal(isNavTabActive('chat', { pathname: ROUTES.chat }), true);
    assert.equal(isNavTabActive('news', { pathname: ROUTES.news }), true);
    assert.equal(isNavTabActive('unknown', { pathname: ROUTES.home }), false);
  });
});

describe('resolveNavPath', () => {
  it('đưa khách ở tab Khám phá sang /scholarships và người đã đăng nhập về trang chủ', () => {
    const explore = { id: 'explore', to: ROUTES.home };
    assert.equal(resolveNavPath(explore, false), ROUTES.scholarships);
    assert.equal(resolveNavPath(explore, true), ROUTES.home);
  });

  it('giữ nguyên đường dẫn cho các tab khác', () => {
    const news = { id: 'news', to: ROUTES.news };
    assert.equal(resolveNavPath(news, false), ROUTES.news);
    assert.equal(resolveNavPath(news, true), ROUTES.news);
  });
});
