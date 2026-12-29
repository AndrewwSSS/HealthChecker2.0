from django.db.models import Q, QuerySet
from django.shortcuts import get_object_or_404

from training.models import Exercise, SavedTraining, Training


def exercise_list(*, user) -> QuerySet[Exercise]:
    return Exercise.objects.filter(Q(owner__isnull=True) | Q(owner=user)).order_by("name", "id")


def training_list(*, user, filters: dict = None) -> QuerySet[Training]:
    """
    The user's trainings, newest first. Optional filters:
    training_type; started_from / started_to (datetimes, so the client can send its own
    local day); ordering "newest" or "oldest".
    """
    filters = filters or {}
    qs = Training.objects.filter(user=user)

    if filters.get("training_type"):
        qs = qs.filter(training_type=filters["training_type"])
    if filters.get("started_from"):
        qs = qs.filter(started_at__gte=filters["started_from"])
    if filters.get("started_to"):
        qs = qs.filter(started_at__lt=filters["started_to"])

    # id breaks ties, so paging is stable when two trainings start at the same time.
    order = ("started_at", "id") if filters.get("ordering") == "oldest" else ("-started_at", "-id")
    return qs.prefetch_related(
        "photos",
        "training_exercises__approaches",
        "training_exercises__exercise",
    ).order_by(*order)


def training_detail(*, user, training_id: int) -> Training:
    return get_object_or_404(Training, id=training_id, user=user)


def saved_training_list(*, user) -> QuerySet[SavedTraining]:
    return SavedTraining.objects.filter(
        Q(user=user) | Q(is_public=True)
    ).prefetch_related(
        "saved_exercises__saved_approaches",
        "saved_exercises__exercise",
    ).order_by("name", "id")
