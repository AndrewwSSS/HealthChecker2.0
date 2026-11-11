from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from common.mixins import ApiAuthMixin
from common.pagination import get_paginated_response
from common.validators import validate_photo_size
from training.models import Approach, Exercise, SavedTraining, Training, TrainingExercise
from training.selectors import exercise_list, saved_training_list, training_detail, training_list
from training.services import (
    approach_create,
    approach_delete,
    approach_update,
    exercise_create,
    exercise_delete,
    exercise_update,
    saved_training_create_from_training,
    saved_training_delete,
    saved_training_update,
    training_add_exercise,
    training_add_photo,
    training_create,
    training_create_from_saved,
    training_delete,
    training_delete_photo,
    training_remove_exercise,
    training_update,
)


# ---------------------------------------------------------------------------
# Serializers
# ---------------------------------------------------------------------------

class ApproachSerializer(serializers.ModelSerializer):
    class Meta:
        model = Approach
        fields = ("id", "weight", "reps", "duration_seconds", "is_complete", "order")


class TrainingExerciseSerializer(serializers.ModelSerializer):
    approaches = ApproachSerializer(many=True, read_only=True)

    class Meta:
        model = TrainingExercise
        fields = ("id", "exercise", "exercise_name_snapshot", "order", "approaches")


class TrainingOutputSerializer(serializers.ModelSerializer):
    training_exercises = TrainingExerciseSerializer(many=True, read_only=True)
    photos = serializers.SerializerMethodField()

    def get_photos(self, obj):
        return [{"id": p.id, "photo": p.photo.url if p.photo else None} for p in obj.photos.all()]

    class Meta:
        model = Training
        fields = ("id", "training_type", "started_at", "duration_minutes", "photos", "training_exercises")


class SavedApproachSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    weight = serializers.FloatField(allow_null=True)
    reps = serializers.IntegerField(allow_null=True)
    duration_seconds = serializers.IntegerField(allow_null=True)
    order = serializers.IntegerField()


class SavedExerciseSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    exercise = serializers.IntegerField(allow_null=True, source="exercise_id")
    exercise_name_snapshot = serializers.CharField()
    order = serializers.IntegerField()
    saved_approaches = SavedApproachSerializer(many=True)


class SavedTrainingOutputSerializer(serializers.ModelSerializer):
    saved_exercises = SavedExerciseSerializer(many=True, read_only=True)
    is_own = serializers.SerializerMethodField()

    def get_is_own(self, obj):
        request = self.context.get("request")
        return obj.user_id == request.user.id if request else False

    class Meta:
        model = SavedTraining
        fields = ("id", "name", "is_public", "is_own", "saved_exercises")


# ---------------------------------------------------------------------------
# Exercise views
# ---------------------------------------------------------------------------

class ExerciseListCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=100)
        description = serializers.CharField(allow_blank=True, default="")
        uses_weight = serializers.BooleanField(default=False)
        uses_reps = serializers.BooleanField(default=True)
        uses_duration = serializers.BooleanField(default=False)

    class OutputSerializer(serializers.ModelSerializer):
        is_system = serializers.SerializerMethodField()

        def get_is_system(self, obj):
            return obj.owner_id is None

        class Meta:
            model = Exercise
            fields = ("id", "name", "description", "uses_weight", "uses_reps", "uses_duration", "is_system")

    class Pagination(LimitOffsetPagination):
        default_limit = 50

    def get(self, request) -> Response:
        exercises = exercise_list(user=request.user)
        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=self.OutputSerializer,
            queryset=exercises,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        exercise = exercise_create(user=request.user, **serializer.validated_data)
        return Response(self.OutputSerializer(exercise).data, status=status.HTTP_201_CREATED)


class ExerciseDetailApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=100, required=False)
        description = serializers.CharField(allow_blank=True, required=False)
        uses_weight = serializers.BooleanField(required=False)
        uses_reps = serializers.BooleanField(required=False)
        uses_duration = serializers.BooleanField(required=False)

    def put(self, request, exercise_id: int) -> Response:
        exercise = get_object_or_404(Exercise, id=exercise_id, owner=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        exercise = exercise_update(exercise=exercise, **serializer.validated_data)
        return Response(ExerciseListCreateApi.OutputSerializer(exercise).data)

    def delete(self, request, exercise_id: int) -> Response:
        exercise_delete(exercise_id=exercise_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Training views
# ---------------------------------------------------------------------------

class TrainingListCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        training_type = serializers.ChoiceField(choices=Training.TRAINING_TYPE_CHOICES, default=Training.OTHER)
        started_at = serializers.DateTimeField(required=False)
        duration_minutes = serializers.IntegerField(required=False, allow_null=True, min_value=1)

    class FilterSerializer(serializers.Serializer):
        training_type = serializers.ChoiceField(choices=Training.TRAINING_TYPE_CHOICES, required=False)
        started_from = serializers.DateTimeField(required=False)
        started_to = serializers.DateTimeField(required=False)
        ordering = serializers.ChoiceField(choices=["newest", "oldest"], required=False)

    class Pagination(LimitOffsetPagination):
        default_limit = 20

    def get(self, request) -> Response:
        filters = self.FilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        trainings = training_list(user=request.user, filters=filters.validated_data)
        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=TrainingOutputSerializer,
            queryset=trainings,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        training = training_create(user=request.user, **serializer.validated_data)
        return Response(TrainingOutputSerializer(training).data, status=status.HTTP_201_CREATED)


class TrainingDetailApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        training_type = serializers.ChoiceField(choices=Training.TRAINING_TYPE_CHOICES, required=False)
        started_at = serializers.DateTimeField(required=False)
        duration_minutes = serializers.IntegerField(required=False, allow_null=True, min_value=1)

    def get(self, request, training_id: int) -> Response:
        training = training_detail(user=request.user, training_id=training_id)
        return Response(TrainingOutputSerializer(training).data)

    def put(self, request, training_id: int) -> Response:
        training = training_detail(user=request.user, training_id=training_id)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        training = training_update(training=training, **serializer.validated_data)
        return Response(TrainingOutputSerializer(training).data)

    def delete(self, request, training_id: int) -> Response:
        training_delete(training_id=training_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class TrainingPhotoApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        photo = serializers.ImageField(validators=[validate_photo_size])

    def post(self, request, training_id: int) -> Response:
        training = training_detail(user=request.user, training_id=training_id)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = training_add_photo(training=training, photo=serializer.validated_data["photo"])
        return Response({"id": photo.id, "photo": photo.photo.url}, status=status.HTTP_201_CREATED)


class TrainingPhotoDeleteApi(ApiAuthMixin, APIView):
    def delete(self, request, training_id: int, photo_id: int) -> Response:
        training_delete_photo(photo_id=photo_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# TrainingExercise views
# ---------------------------------------------------------------------------

class TrainingExerciseApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        exercise_id = serializers.IntegerField()

    def post(self, request, training_id: int) -> Response:
        training = training_detail(user=request.user, training_id=training_id)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        te = training_add_exercise(
            training=training,
            exercise_id=serializer.validated_data["exercise_id"],
            user=request.user,
        )
        return Response(TrainingExerciseSerializer(te).data, status=status.HTTP_201_CREATED)


class TrainingExerciseDeleteApi(ApiAuthMixin, APIView):
    def delete(self, request, training_id: int, te_id: int) -> Response:
        training_remove_exercise(training_exercise_id=te_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Approach views
# ---------------------------------------------------------------------------

class ApproachCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        weight = serializers.FloatField(required=False, allow_null=True)
        reps = serializers.IntegerField(required=False, allow_null=True, min_value=0)
        duration_seconds = serializers.IntegerField(required=False, allow_null=True, min_value=0)

    def post(self, request, training_id: int, te_id: int) -> Response:
        te = get_object_or_404(TrainingExercise, id=te_id, training__user=request.user, training_id=training_id)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        approach = approach_create(training_exercise=te, **serializer.validated_data)
        return Response(ApproachSerializer(approach).data, status=status.HTTP_201_CREATED)


class ApproachDetailApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        weight = serializers.FloatField(required=False, allow_null=True)
        reps = serializers.IntegerField(required=False, allow_null=True, min_value=0)
        duration_seconds = serializers.IntegerField(required=False, allow_null=True, min_value=0)
        is_complete = serializers.BooleanField(required=False)

    def put(self, request, approach_id: int) -> Response:
        approach = get_object_or_404(Approach, id=approach_id, training_exercise__training__user=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        approach = approach_update(approach=approach, **serializer.validated_data)
        return Response(ApproachSerializer(approach).data)

    def delete(self, request, approach_id: int) -> Response:
        approach_delete(approach_id=approach_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# SavedTraining views
# ---------------------------------------------------------------------------

class SavedTrainingListCreateApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        training_id = serializers.IntegerField()
        name = serializers.CharField(max_length=100)

    class Pagination(LimitOffsetPagination):
        default_limit = 20

    def get(self, request) -> Response:
        saved = saved_training_list(user=request.user)
        return get_paginated_response(
            pagination_class=self.Pagination,
            serializer_class=SavedTrainingOutputSerializer,
            queryset=saved,
            request=request,
            view=self,
        )

    def post(self, request) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        training = get_object_or_404(Training, id=serializer.validated_data["training_id"], user=request.user)
        saved = saved_training_create_from_training(
            training=training,
            name=serializer.validated_data["name"],
            user=request.user,
        )
        return Response(
            SavedTrainingOutputSerializer(saved, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class SavedTrainingDetailApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        name = serializers.CharField(max_length=100, required=False)
        is_public = serializers.BooleanField(required=False)

    def put(self, request, saved_training_id: int) -> Response:
        saved = get_object_or_404(SavedTraining, id=saved_training_id, user=request.user)
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        saved = saved_training_update(saved_training=saved, **serializer.validated_data)
        return Response(SavedTrainingOutputSerializer(saved, context={"request": request}).data)

    def delete(self, request, saved_training_id: int) -> Response:
        saved_training_delete(saved_training_id=saved_training_id, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SavedTrainingLoadApi(ApiAuthMixin, APIView):
    class InputSerializer(serializers.Serializer):
        training_type = serializers.ChoiceField(choices=Training.TRAINING_TYPE_CHOICES, default=Training.OTHER)
        started_at = serializers.DateTimeField(required=False)

    def post(self, request, saved_training_id: int) -> Response:
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        training = training_create_from_saved(
            saved_training_id=saved_training_id,
            user=request.user,
            **serializer.validated_data,
        )
        return Response(TrainingOutputSerializer(training).data, status=status.HTTP_201_CREATED)
