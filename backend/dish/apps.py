from django.apps import AppConfig
from django.db.models.signals import post_delete

from common.files import delete_files_with_row


class DishConfig(AppConfig):
    name = "dish"

    def ready(self):
        for model in ("Product", "Dish"):
            post_delete.connect(delete_files_with_row, sender=self.get_model(model))
