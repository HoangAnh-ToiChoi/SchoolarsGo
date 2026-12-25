import { AppError, user as userErrors } from '~/constants/errors.js';
import userModel from '~/models/user.model.js';
import { toPageMeta } from '~/utils/pagination.js';

class UserService {
  async list(filters) {
    const { rows, total } = await userModel.findPage(filters);
    return { data: rows, meta: toPageMeta(filters, total) };
  }

  async changeRole(id, role, actor) {
    this.#assertNotSelf(id, actor);
    const result = await userModel.changeRole(id, role, actor);
    return this.#unwrap(result);
  }

  async changeStatus(id, isActive, actor) {
    this.#assertNotSelf(id, actor);
    const result = await userModel.changeStatus(id, isActive, actor);
    return this.#unwrap(result);
  }

  async unlockLogin(id, actor) {
    const user = await userModel.unlockLogin(id, actor);
    return this.#unwrap({ user });
  }

  #assertNotSelf(id, actor) {
    if (id === actor.id) throw new AppError(userErrors.SELF_MODIFICATION_FORBIDDEN);
  }

  #unwrap({ user, isLastAdmin }) {
    if (isLastAdmin) throw new AppError(userErrors.LAST_ADMIN);
    if (!user) throw new AppError(userErrors.NOT_FOUND);
    return user;
  }
}

export default new UserService();
