from pydantic import BaseModel, ConfigDict


class ContractModel(BaseModel):
    # Bên nhận bỏ qua trường lạ: thêm trường mới vào hợp đồng không làm vỡ bản cũ
    model_config = ConfigDict(extra="ignore")
