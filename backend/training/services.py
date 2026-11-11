from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError

from training.models import (
    Approach,
    Exercise,
    SavedApproach,
    SavedTraining,
    SavedTrainingExercise,
    Training,
    TrainingExercise,
    TrainingPhoto,
)


# ---------------------------------------------------------------------------
# Exercise
# ---------------------------------------------------------------------------

def exercise_create(*, user, name: str, description: str = "", uses_weight: bool = False, uses_reps: bool = True, uses_duration: bool = False) -> Exercise:
    if Exercise.objects.filter(owner__isnull=True, name=name).exists():
        raise ValidationError(f"'{name}' is already a system exercise.")
    if Exercise.objects.filter(owner=user, name=name).exists():
        raise ValidationError({"name": ["You already have an exercise with this name."]})
    return Exercise.objects.create(
        owner=user,
        name=name,
        description=description,
        uses_weight=uses_weight,
        uses_reps=uses_reps,
        uses_duration=uses_duration,
    )


def exercise_update(*, exercise: Exercise, name: str = None, description: str = None, uses_weight: bool = None, uses_reps: bool = None, uses_duration: bool = None) -> Exercise:
    if name is not None and name != exercise.name:
        if Exercise.objects.filter(owner__isnull=True, name=name).exists():
            raise ValidationError(f"'{name}' is already a system exercise.")
        if Exercise.objects.filter(owner=exercise.owner, name=name).exists():
            raise ValidationError({"name": ["You already have an exercise with this name."]})
        exercise.name = name
    if description is not None:
        exercise.description = description
    if uses_weight is not None:
        exercise.uses_weight = uses_weight
    if uses_reps is not None:
        exercise.uses_reps = uses_reps
    if uses_duration is not None:
        exercise.uses_duration = uses_duration
    exercise.save()
    return exercise


def exercise_delete(*, exercise_id: int, user) -> None:
    ex = get_object_or_404(Exercise, id=exercise_id, owner=user)
    ex.delete()


# ---------------------------------------------------------------------------
# Training
# ---------------------------------------------------------------------------

def training_create(*, user, training_type: str = Training.OTHER, started_at=None, duration_minutes: int = None) -> Training:
    kwargs = {"user": user, "training_type": training_type}
    if started_at is not None:
        kwargs["started_at"] = started_at
    if duration_minutes is not None:
        kwargs["duration_minutes"] = duration_minutes
    return Training.objects.create(**kwargs)


def training_update(*, training: Training, training_type: str = None, started_at=None, duration_minutes=None) -> Training:
    if training_type is not None:
        training.training_type = training_type
    if started_at is not None:
        training.started_at = started_at
    if duration_minutes is not None:
        training.duration_minutes = duration_minutes
    training.save()
    return training


def training_delete(*, training_id: int, user) -> None:
    t = get_object_or_404(Training, id=training_id, user=user)
    t.delete()


def training_add_photo(*, training: Training, photo) -> TrainingPhoto:
    return TrainingPhoto.objects.create(training=training, photo=photo)


def training_delete_photo(*, photo_id: int, user) -> None:
    photo = get_object_or_404(TrainingPhoto, id=photo_id, training__user=user)
    photo.delete()


# ---------------------------------------------------------------------------
# TrainingExercise
# ---------------------------------------------------------------------------

def training_add_exercise(*, training: Training, exercise_id: int, user) -> TrainingExercise:
    from django.db.models import Q
    exercise = get_object_or_404(
        Exercise,
        Q(owner__isnull=True) | Q(owner=user),
        id=exercise_id,
    )
    order = training.training_exercises.count()
    return TrainingExercise.objects.create(
        training=training,
        exercise=exercise,
        exercise_name_snapshot=exercise.name,
        order=order,
    )


def training_remove_exercise(*, training_exercise_id: int, user) -> None:
    te = get_object_or_404(TrainingExercise, id=training_exercise_id, training__user=user)
    te.delete()


# ---------------------------------------------------------------------------
# Approach
# ---------------------------------------------------------------------------

def approach_create(*, training_exercise: TrainingExercise, weight=None, reps=None, duration_seconds=None) -> Approach:
    order = training_exercise.approaches.count()
    return Approach.objects.create(
        training_exercise=training_exercise,
        weight=weight,
        reps=reps,
        duration_seconds=duration_seconds,
        is_complete=False,
        order=order,
    )


def approach_update(*, approach: Approach, weight=None, reps=None, duration_seconds=None, is_complete=None) -> Approach:
    if weight is not None:
        approach.weight = weight
    if reps is not None:
        approach.reps = reps
    if duration_seconds is not None:
        approach.duration_seconds = duration_seconds
    if is_complete is not None:
        approach.is_complete = is_complete
    approach.save()
    return approach


def approach_delete(*, approach_id: int, user) -> None:
    a = get_object_or_404(Approach, id=approach_id, training_exercise__training__user=user)
    a.delete()


# ---------------------------------------------------------------------------
# SavedTraining
# ---------------------------------------------------------------------------

def saved_training_create_from_training(*, training: Training, name: str, user) -> SavedTraining:
    if SavedTraining.objects.filter(user=user, name=name).exists():
        raise ValidationError(f"You already have a saved training named '{name}'.")

    saved = SavedTraining.objects.create(user=user, name=name)

    for te in training.training_exercises.prefetch_related("approaches").order_by("order"):
        ste = SavedTrainingExercise.objects.create(
            saved_training=saved,
            exercise=te.exercise,
            exercise_name_snapshot=te.exercise_name_snapshot,
            order=te.order,
        )
        for approach in te.approaches.order_by("order"):
            SavedApproach.objects.create(
                saved_training_exercise=ste,
                weight=approach.weight,
                reps=approach.reps,
                duration_seconds=approach.duration_seconds,
                order=approach.order,
            )

    return saved


def saved_training_update(*, saved_training: SavedTraining, name: str = None, is_public: bool = None) -> SavedTraining:
    if name is not None and name != saved_training.name:
        if SavedTraining.objects.filter(user=saved_training.user, name=name).exists():
            raise ValidationError(f"You already have a saved training named '{name}'.")
        saved_training.name = name
    if is_public is not None:
        saved_training.is_public = is_public
    saved_training.save()
    return saved_training


def saved_training_delete(*, saved_training_id: int, user) -> None:
    st = get_object_or_404(SavedTraining, id=saved_training_id, user=user)
    st.delete()


def training_create_from_saved(*, saved_training_id: int, user, training_type: str = Training.OTHER, started_at=None) -> Training:
    from django.db.models import Q
    saved = get_object_or_404(
        SavedTraining,
        Q(user=user) | Q(is_public=True),
        id=saved_training_id,
    )

    training = training_create(user=user, training_type=training_type, started_at=started_at)

    for ste in saved.saved_exercises.prefetch_related("saved_approaches").order_by("order"):
        te = TrainingExercise.objects.create(
            training=training,
            exercise=ste.exercise,
            exercise_name_snapshot=ste.exercise_name_snapshot,
            order=ste.order,
        )
        for sa in ste.saved_approaches.order_by("order"):
            Approach.objects.create(
                training_exercise=te,
                weight=sa.weight,
                reps=sa.reps,
                duration_seconds=sa.duration_seconds,
                is_complete=False,
                order=sa.order,
            )

    return training
