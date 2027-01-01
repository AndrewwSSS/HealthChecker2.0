from datetime import timedelta

from django.apps import apps
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand
from django.db import models
from django.utils import timezone

# A newer file may belong to a request that has not saved its row yet.
MIN_AGE = timedelta(hours=24)


class Command(BaseCommand):
    help = "List photo files that no row uses, older than 24 hours. Deletes them only with --delete."

    def add_arguments(self, parser):
        parser.add_argument("--delete", action="store_true", help="Delete the files for good.")

    def handle(self, *args, delete, **options):
        orphans = self._find_orphans()
        for name in orphans:
            if delete:
                default_storage.delete(name)
            self.stdout.write(name)

        if delete:
            self.stdout.write(self.style.SUCCESS(f"Deleted files: {len(orphans)}"))
        else:
            self.stdout.write(f"Unused files: {len(orphans)}. Nothing was deleted; add --delete to delete them.")

    def _find_orphans(self) -> list[str]:
        fields = [
            field
            for model in apps.get_models()
            for field in model._meta.concrete_fields
            if isinstance(field, models.FileField)
        ]
        # Files are listed before the rows are read, so a photo saved in between counts as used.
        stored = {name for folder in {field.upload_to for field in fields} for name in self._files_in(folder)}
        used = {name for field in fields for name in field.model.objects.values_list(field.name, flat=True)}
        newest = timezone.now() - MIN_AGE
        return sorted(name for name in stored - used if default_storage.get_modified_time(name) < newest)

    def _files_in(self, folder: str) -> list[str]:
        try:
            _, names = default_storage.listdir(folder)
        except FileNotFoundError:
            return []  # nothing was uploaded there yet
        return [f"{folder}{name}" for name in names if name]
