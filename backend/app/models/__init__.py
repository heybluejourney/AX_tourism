# 테이블을 한곳에서 불러와 create_all 이 모두 만들도록 한다.
from app.models.catalog import Business, Package, PackageItem, Program  # noqa: F401
from app.models.onboarding import Application, Content  # noqa: F401
