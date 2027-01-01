from datetime import date, datetime
from typing import Annotated, Literal
from uuid import uuid4

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    create_model,
    model_validator,
)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_max_length=16000)


class MarkdownInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


def valid_day(s):
    date.fromisoformat(s)
    return s


def timestamp(s):
    datetime.fromisoformat(s)
    return s


def url(s):
    if s:
        TypeAdapter(HttpUrl).validate_python(s)
    return s


Day = Annotated[str, Field(pattern=r"^\d{4}-\d\d-\d\d$"), AfterValidator(valid_day)]
Time = Annotated[
    str,
    Field(pattern=r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$"),
    AfterValidator(timestamp),
]
ID = Annotated[str, Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$")]
Text = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16000)
]
Priority = Literal["core", "recommended", "advanced"]
Mastery = Literal["not_started", "in_progress", "mastered", "review_needed"]
Status = Literal["todo", "in_progress", "done"]
def unique_tags(values: list[str]) -> list[str]:
    return list(dict.fromkeys(values))


Order = Annotated[int, Field(ge=-2147483648, le=2147483647)]
Minutes = Annotated[int, Field(ge=0, le=2147483647)]
Items = Annotated[list[Text], Field(max_length=500)]
ReadingStatus = Literal["unread", "reading", "read"]
GoalStatus = Literal["active", "completed", "archived"]
FocusMode = Literal["pomodoro", "stopwatch"]
FocusStatus = Literal["running", "completed", "cancelled"]
ReflectionPeriod = Literal["daily", "weekly"]
SourceUrl = Annotated[
    str, Field(max_length=16000, pattern=r"^(https?://\S+|)$"), AfterValidator(url)
]
Year = Annotated[int, Field(ge=1900, le=2100)]
ShortStr = Annotated[str, Field(max_length=16000)]
Markdown = Annotated[str, Field(max_length=200000)]
Tag = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)
]
Tags = Annotated[list[Tag], Field(max_length=50), AfterValidator(unique_tags)]


class Resource(Input):
    type: Literal["course", "doc", "paper", "video", "book", "repo", "article", "other"]
    title: Text
    url: Annotated[str, Field(pattern=r"^(https?://\S+|)$"), AfterValidator(url)]
    note: str = ""


class Domain(Input):
    id: ID
    name: Text
    description: str = ""
    sort_order: Order = 0


class Node(Input):
    domain_id: ID
    title: Text
    plain_intro: Text
    why_learn: Text
    bci_connection: Text
    priority: Priority
    estimated_minutes: Annotated[int, Field(gt=0, le=2147483647)]
    learning_topics: Items
    recommended_resources: Annotated[list[Resource], Field(max_length=500)]
    mastery_criteria: Items
    practice_tasks: Items
    prerequisite_ids: Annotated[list[ID], Field(max_length=500)] = []
    mastery_status: Mastery = "not_started"
    sort_order: Order = 0


class CreateNode(Node):
    id: ID = Field(default_factory=lambda: uuid4().hex)


class ImportNode(Node):
    id: ID
    prerequisite_ids: Annotated[list[ID], Field(max_length=500)]
    mastery_source: Literal["manual", "practice", "assessment"] = "manual"
    mastery_updated_at: Time | None = None


class Tree(Input):
    schema_version: Literal["1.0"]
    exported_at: Time | None = None
    domains: Annotated[list[Domain], Field(max_length=500)]
    nodes: Annotated[list[ImportNode], Field(max_length=5000)]


class Reset(Input):
    mode: Literal["merge", "replace"] = "merge"


class Import(Input):
    mode: Literal["merge", "replace"]
    preserve_progress: bool = True
    tree: Tree


class Task(Input):
    title: Text
    task_date: Day
    status: Status = "todo"
    node_id: ID | None = None
    planned_minutes: Minutes = 0
    actual_minutes: Minutes = 0
    note: str = ""
    sort_order: Order = 0


class Log(Input):
    study_date: Day
    duration_minutes: Annotated[int, Field(ge=1, le=1440)]
    node_id: ID | None = None
    task_id: ID | None = None
    summary: str = ""


class NodeNote(MarkdownInput):
    content_md: Markdown


class Paper(MarkdownInput):
    title: Text
    authors: ShortStr = ""
    year: Year | None = None
    venue: ShortStr = ""
    source_url: SourceUrl = ""
    reading_status: ReadingStatus = "unread"
    node_id: ID | None = None
    summary_md: Markdown = ""
    tags: Tags = []


class WeeklyGoal(Input):
    week_start: Day
    title: Text
    target_minutes: Minutes = 0
    node_id: ID | None = None
    status: GoalStatus = "active"
    note: str = ""
    sort_order: Order = 0


class FocusStart(Input):
    mode: FocusMode
    planned_minutes: Annotated[int, Field(ge=1, le=180)] | None = None
    node_id: ID | None = None
    task_id: ID | None = None
    note: str = ""

    @model_validator(mode="after")
    def validate_planned_minutes(self):
        if self.mode == "pomodoro" and self.planned_minutes is None:
            raise ValueError("番茄钟模式必须设置计划时长（1..180 分钟）")
        return self


class FocusFinish(Input):
    study_date: Day | None = None
    duration_minutes: Annotated[int, Field(ge=1, le=1440)] | None = None
    summary: str | None = None


class ReflectionInput(MarkdownInput):
    content_md: Markdown
    mood: Annotated[str, Field(max_length=64)] = ""


def partial(model, base=Input):
    # Missing fields are excluded on dump. Explicit null still requires a nullable type.
    return create_model(
        model.__name__ + "Patch",
        __base__=base,
        **{k: (f.rebuild_annotation(), None) for k, f in model.model_fields.items()},
    )


NodePatch = partial(Node)
TaskPatch = partial(Task)
PaperPatch = partial(Paper, base=MarkdownInput)
WeeklyGoalPatch = partial(WeeklyGoal)
