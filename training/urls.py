from django.urls import path

from training.views import (
    ApproachCreateApi,
    ApproachDetailApi,
    ExerciseDetailApi,
    ExerciseListCreateApi,
    SavedTrainingDetailApi,
    SavedTrainingListCreateApi,
    SavedTrainingLoadApi,
    TrainingDetailApi,
    TrainingExerciseApi,
    TrainingExerciseDeleteApi,
    TrainingListCreateApi,
    TrainingPhotoApi,
    TrainingPhotoDeleteApi,
)

urlpatterns = [
    # Exercises
    path("exercises/", ExerciseListCreateApi.as_view(), name="exercise-list-create"),
    path("exercises/<int:exercise_id>/", ExerciseDetailApi.as_view(), name="exercise-detail"),

    # Trainings
    path("trainings/", TrainingListCreateApi.as_view(), name="training-list-create"),
    path("trainings/<int:training_id>/", TrainingDetailApi.as_view(), name="training-detail"),
    path("trainings/<int:training_id>/photos/", TrainingPhotoApi.as_view(), name="training-photo-add"),
    path("trainings/<int:training_id>/photos/<int:photo_id>/", TrainingPhotoDeleteApi.as_view(), name="training-photo-delete"),

    # Training exercises
    path("trainings/<int:training_id>/exercises/", TrainingExerciseApi.as_view(), name="training-exercise-add"),
    path("trainings/<int:training_id>/exercises/<int:te_id>/", TrainingExerciseDeleteApi.as_view(), name="training-exercise-delete"),

    # Approaches
    path("trainings/<int:training_id>/exercises/<int:te_id>/approaches/", ApproachCreateApi.as_view(), name="approach-create"),
    path("approaches/<int:approach_id>/", ApproachDetailApi.as_view(), name="approach-detail"),

    # Saved trainings
    path("saved-trainings/", SavedTrainingListCreateApi.as_view(), name="saved-training-list-create"),
    path("saved-trainings/<int:saved_training_id>/", SavedTrainingDetailApi.as_view(), name="saved-training-detail"),
    path("saved-trainings/<int:saved_training_id>/load/", SavedTrainingLoadApi.as_view(), name="saved-training-load"),
]
