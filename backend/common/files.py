import logging

from django.db import models, transaction
from django.db.models.fields.files import FieldFile

logger = logging.getLogger(__name__)


def delete_file_after_commit(file: FieldFile) -> None:
    """Deletes a stored file once the current transaction is committed; a rollback keeps it."""
    if not file:
        return
    storage, name = file.storage, file.name

    def delete():
        try:
            storage.delete(name)
        except Exception:
            # The row is already gone, so a storage error must not fail the request.
            logger.exception("Could not delete the file %s", name)

    transaction.on_commit(delete)


def delete_files_with_row(sender, instance, **kwargs) -> None:
    """post_delete receiver: deletes the files of a deleted row, also when it was deleted by a cascade."""
    for field in sender._meta.concrete_fields:
        if isinstance(field, models.FileField):
            delete_file_after_commit(getattr(instance, field.name))
