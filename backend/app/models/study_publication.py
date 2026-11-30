"""The published version of a study, and the minor edits made to it.

When a study passes its quality check, the data of that version is frozen
for download (see `app.services.study_publication`): one `PublishedRow` per
row of every download dataset, holding the values of its fields. Public
downloads read published studies from these rows, so a laboratory can work
on a new version of the data while the checked one stays available - until
the new version passes and replaces it.

The study's own details (title, authors, DOI, ...) and its laboratory are
not frozen: corrections to them are minor edits, which go public right away
and are logged as `StudyMinorEdit` for quality checkers to see.
"""

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Index, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


class StudyPublication(Base):
    """Marks that a study's checked version is frozen for download."""

    __tablename__ = "study_publication"

    study_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("study.id", ondelete="CASCADE"), primary_key=True
    )
    # The review round that passed (None for studies frozen without one).
    round_number: Mapped[Optional[int]]
    frozen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # What the study page's data endpoints returned for the published
    # version ({"scenarios": [...], "samples": [...], ...}), served with
    # ?version=published. None until built (app.services.study_publication).
    views: Mapped[Optional[dict]] = mapped_column(JSONB)


class PublishedRow(Base):
    """One row of a download dataset, as published."""

    __tablename__ = "published_row"
    __table_args__ = (Index("ix_published_row_dataset_study", "dataset", "study_id"),)

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    study_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("study.id", ondelete="CASCADE")
    )
    # The dataset key (app.services.data_export.fields).
    dataset: Mapped[str]
    # The dataset's row id, as text: unique within the dataset.
    row_id: Mapped[str] = mapped_column(Text)
    # Field key -> value, JSON-encoded (dates as ISO strings).
    values: Mapped[dict] = mapped_column(JSONB)


class StudyMinorEdit(Base):
    """A change to the details of a published study, which went public
    without another quality check."""

    __tablename__ = "study_minor_edit"

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    study_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("study.id", ondelete="CASCADE"), index=True
    )
    edited_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    edited_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("user.id", ondelete="SET NULL")
    )
    edited_by: Mapped[Optional["User"]] = relationship(lazy="selectin", foreign_keys=[edited_by_id])
    # [{"key": ..., "label": ..., "old": ..., "new": ...}, ...]
    changes: Mapped[list] = mapped_column(JSONB)


from app.models.user import User
