from django.db.models import Q, QuerySet

from training.models import Exercise, SavedTraining, Training


def exercise_list(*, user) -> QuerySet[Exercise]:
    return Exercise.objects.filter(Q(owner__isnull=True) | Q(owner=user))


def training_list(*, user) -> QuerySet[Training]:
    return Training.objects.filter(user=user).prefetch_related(
        "photos",
        "training_exercises__approaches",
        "training_exercises__exercise",
    ).order_by("-started_at")


def training_detail(*, user, training_id: int) -> Training:
    from django.shortcuts import get_object_or_404
    return get_object_or_404(Training, id=training_id, user=user)


def saved_training_list(*, user) -> QuerySet[SavedTraining]:
    return SavedTraining.objects.filter(
        Q(user=user) | Q(is_public=True)
    ).prefetch_related(
        "saved_exercises__saved_approaches",
        "saved_exercises__exercise",
    ).order_by("name")
