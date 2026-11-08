from django.db import models
from django.db.models import Q
from django.utils import timezone


class Exercise(models.Model):
    """
    Exercise definition. owner=None means system exercise (loaded from fixture).
    Users can create their own exercises.
    """

    owner = models.ForeignKey(
        "account.Account",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="exercises",
    )
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    uses_weight = models.BooleanField(default=False)
    uses_reps = models.BooleanField(default=True)
    uses_duration = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["name", "owner"],
                condition=Q(owner__isnull=False),
                name="unique_exercise_name_per_owner",
            ),
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(owner__isnull=True),
                name="unique_exercise_name_system",
            ),
        ]

    def __str__(self):
        return self.name


class Training(models.Model):
    POWER = "power"
    SWIMMING = "swimming"
    WALKING = "walking"
    RUNNING = "running"
    CYCLING = "cycling"
    YOGA = "yoga"
    OTHER = "other"

    TRAINING_TYPE_CHOICES = [
        (POWER, "Power"),
        (SWIMMING, "Swimming"),
        (WALKING, "Walking"),
        (RUNNING, "Running"),
        (CYCLING, "Cycling"),
        (YOGA, "Yoga"),
        (OTHER, "Other"),
    ]

    user = models.ForeignKey(
        "account.Account",
        on_delete=models.CASCADE,
        related_name="trainings",
    )
    training_type = models.CharField(
        max_length=20,
        choices=TRAINING_TYPE_CHOICES,
        default=OTHER,
    )
    started_at = models.DateTimeField(default=timezone.now)
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)

    def __str__(self):
        return f"{self.training_type} – {self.started_at:%Y-%m-%d %H:%M}"


class TrainingPhoto(models.Model):
    training = models.ForeignKey(
        Training,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    photo = models.ImageField(upload_to="trainings/")


class TrainingExercise(models.Model):
    training = models.ForeignKey(
        Training,
        on_delete=models.CASCADE,
        related_name="training_exercises",
    )
    exercise = models.ForeignKey(
        Exercise,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="training_exercises",
    )
    exercise_name_snapshot = models.CharField(max_length=100)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class Approach(models.Model):
    training_exercise = models.ForeignKey(
        TrainingExercise,
        on_delete=models.CASCADE,
        related_name="approaches",
    )
    weight = models.FloatField(null=True, blank=True)
    reps = models.PositiveIntegerField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    is_complete = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class SavedTraining(models.Model):
    user = models.ForeignKey(
        "account.Account",
        on_delete=models.CASCADE,
        related_name="saved_trainings",
    )
    name = models.CharField(max_length=100)
    is_public = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "name"],
                name="unique_saved_training_name_per_user",
            )
        ]

    def __str__(self):
        return self.name


class SavedTrainingExercise(models.Model):
    saved_training = models.ForeignKey(
        SavedTraining,
        on_delete=models.CASCADE,
        related_name="saved_exercises",
    )
    exercise = models.ForeignKey(
        Exercise,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    exercise_name_snapshot = models.CharField(max_length=100)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]


class SavedApproach(models.Model):
    saved_training_exercise = models.ForeignKey(
        SavedTrainingExercise,
        on_delete=models.CASCADE,
        related_name="saved_approaches",
    )
    weight = models.FloatField(null=True, blank=True)
    reps = models.PositiveIntegerField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]
