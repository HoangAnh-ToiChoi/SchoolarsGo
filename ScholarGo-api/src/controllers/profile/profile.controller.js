import profileService from '~/services/profile/profile.service.js';
import cvExtractService from '~/services/cv/cvExtract.service.js';

class ProfileController {
  async getProfile(req, res) {
    const data = await profileService.getProfile(req.user.id);
    return res.success(data);
  }

  async parseCv(req, res) {
    const data = await cvExtractService.extract(req.user.id, req.file);
    return res.success(data, 'Đã đọc CV và cập nhật hồ sơ');
  }

  async updateProfile(req, res) {
    const data = await profileService.updateProfile(req.user.id, req.body);
    return res.success(data, 'Profile updated');
  }
}

export default new ProfileController();