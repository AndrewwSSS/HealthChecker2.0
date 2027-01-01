from django.apps import AppConfig
from django.db.models.signals import post_delete

from common.files import delete_files_with_row


class TrainingConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "training"

    def ready(self):
        post_delete.connect(delete_files_with_row, sender=self.get_model("TrainingPhoto"))
