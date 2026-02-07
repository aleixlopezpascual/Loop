import React, { useContext, useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../App";
import {
  CalendarRange,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  Edit2,
  Flag,
  Pencil,
  User,
} from "lucide-react";
import {
  StudyTask,
  Subject,
  Mission,
  PlannerEvent,
  PlannerEventType,
  StudentReportProfile,
  Classroom,
} from "../types";
import { useAuth } from "../hooks/useAuth";
import {
  getStudentMissions,
  getTeacherClasses,
  getClassMissions,
  getPlannerEventsForStudent,
  getPlannerEventsForTeacher,
  getPlannerEventsForParent,
  createPlannerEvent,
  updatePlannerEvent,
  deletePlannerEvent,
  getStudentsForParent,
  getStudentsForTeacher,
  getStudentClasses,
} from "../services/classroomService";

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8 AM to 8 PM
const LAST_HOUR = HOURS[HOURS.length - 1];
const defaultEndHour = (startHour: number) => Math.min(startHour + 1, LAST_HOUR);
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Map standard JS Date getDay (0=Sun) to our App Day strings
const getDayString = (date: Date) => {
  const map = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return map[date.getDay()];
};

const formatDateISO = (date: Date) =>
  date.getFullYear() +
  "-" +
  String(date.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(date.getDate()).padStart(2, "0");

const formatHour = (h: number) => (h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`);

const formatEventTime = (ev: PlannerEvent) =>
  ev.allDay
    ? "All day"
    : ev.endHour != null && ev.endHour !== ev.hour
      ? `${formatHour(ev.hour)} – ${formatHour(ev.endHour)}`
      : formatHour(ev.hour);

/** Monday of the week containing date */
const getMonday = (date: Date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
};

export interface CalendarDeadline {
  id: string;
  title: string;
  dueDate: string;
  className?: string;
}

const PARENT_EVENT_TYPES: PlannerEventType[] = [
  "EXTRACURRICULAR",
  "SICK_DAY",
  "DOCTOR_APPOINTMENT",
];

/** Distinct colours for classes (sidebar and Class events) */
const CLASS_COLORS = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#65a30d",
  "#be185d",
];

const getClassColor = (classId: string, orderedClassIds: string[]): string => {
  const i = orderedClassIds.indexOf(classId);
  return CLASS_COLORS[i < 0 ? 0 : i % CLASS_COLORS.length];
};

/** All event types (Extracurricular, Sick Day, Doctor, and Class when no classId) use grey */
const EVENT_TYPE_GREY = "#6b7280";

const formatEventTypeLabel = (type: PlannerEventType): string => {
  const labels: Record<PlannerEventType, string> = {
    CLASS: "Class",
    EXTRACURRICULAR: "Extracurricular",
    SICK_DAY: "Sick Day",
    DOCTOR_APPOINTMENT: "Doctor Appointment",
  };
  return labels[type] ?? type.replace("_", " ");
};

const StudyPlan: React.FC = () => {
  const { user, role } = useAuth();
  const { state, addStudyTask, deleteStudyTask, addSubject, editSubject } = useContext(AppContext);
  const { studyPlan, subjects } = state;
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showAddEventModal, setShowAddEventModal] = useState(false);

  // View State
  const [viewMode, setViewMode] = useState<"DAY" | "WEEK" | "MONTH" | "YEAR">("WEEK");
  const [currentDate, setCurrentDate] = useState(new Date());

  // Role-based data
  const [missions, setMissions] = useState<Mission[]>([]);
  const [plannerEvents, setPlannerEvents] = useState<PlannerEvent[]>([]);
  const [teacherClasses, setTeacherClasses] = useState<Classroom[]>([]);
  const [teacherStudents, setTeacherStudents] = useState<StudentReportProfile[]>([]);
  const [classMap, setClassMap] = useState<Record<string, string>>({});
  const [children, setChildren] = useState<StudentReportProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");

  // New Task State
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDay, setNewTaskDay] = useState("Mon");
  const [newTaskHour, setNewTaskHour] = useState(9);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  // Add Event state (Teacher: CLASS; Parent: type + child)
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDay, setNewEventDay] = useState("Mon");
  const [newEventHour, setNewEventHour] = useState(9);
  const [newEventType, setNewEventType] = useState<PlannerEventType>("EXTRACURRICULAR");
  const [newEventClassId, setNewEventClassId] = useState("");
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [isRecurringEvent, setIsRecurringEvent] = useState(true);
  const [newEventDate, setNewEventDate] = useState(() => formatDateISO(new Date()));
  const [newEventEndHour, setNewEventEndHour] = useState<number | null>(defaultEndHour(9));
  const [newEventAllDay, setNewEventAllDay] = useState(false);

  const [selectedDeadline, setSelectedDeadline] = useState<CalendarDeadline | null>(null);

  // Subject Edit State
  const [editingSubjectOldName, setEditingSubjectOldName] = useState<string | null>(null);
  const [subjectFormName, setSubjectFormName] = useState("");
  const [subjectFormColor, setSubjectFormColor] = useState("#ef4444");

  // Teacher / Student / Parent: filter which events show on the calendar (per-class + event types; teacher also by student)
  const [plannerEventFilters, setPlannerEventFilters] = useState<{
    classIds: Record<string, boolean>;
    studentIds: Record<string, boolean>;
    extracurricular: boolean;
    sickDay: boolean;
    doctorAppointment: boolean;
  }>({
    classIds: {},
    studentIds: {},
    extracurricular: true,
    sickDay: true,
    doctorAppointment: true,
  });

  const navigate = useNavigate();
  const isStudent = role === "STUDENT";
  const isTeacher = role === "TEACHER";
  const isParent = role === "PARENT";
  const canAddEvent = isTeacher || isParent;
  const canEditEvent = (ev: PlannerEvent) => !!user && ev.creatorId === user.id;
  const canAddTask = false; // Students: read-only per plan; Teachers/Parents use Add Event only
  // Students only see planner events (classes + parent events), not hardcoded subject tasks
  const displayStudyPlan = isStudent ? [] : studyPlan;

  const studentNameById = useMemo(() => {
    const m = new Map<string, string>();
    teacherStudents.forEach((s) => m.set(s.userId, s.name));
    return m;
  }, [teacherStudents]);

  const appliesPlannerFilter = isTeacher || isStudent || (isParent && selectedChildId);
  const displayedPlannerEvents = useMemo(() => {
    if (!appliesPlannerFilter) return plannerEvents;
    return plannerEvents.filter((ev) => {
      switch (ev.type) {
        case "CLASS":
          if (ev.classId != null && plannerEventFilters.classIds[ev.classId] === false)
            return false;
          break;
        case "EXTRACURRICULAR":
          if (!plannerEventFilters.extracurricular) return false;
          break;
        case "SICK_DAY":
          if (!plannerEventFilters.sickDay) return false;
          break;
        case "DOCTOR_APPOINTMENT":
          if (!plannerEventFilters.doctorAppointment) return false;
          break;
        default:
          break;
      }
      // Teacher: also filter by student (events without studentId always pass)
      if (
        isTeacher &&
        ev.studentId != null &&
        plannerEventFilters.studentIds[ev.studentId] === false
      )
        return false;
      return true;
    });
  }, [appliesPlannerFilter, isTeacher, plannerEvents, plannerEventFilters]);

  // Deadlines derived from missions (with due_date)
  const deadlines: CalendarDeadline[] = missions
    .filter((m) => m.dueDate)
    .map((m) => ({
      id: m.id,
      title: m.title,
      dueDate: m.dueDate!,
      className: classMap[m.classId],
    }));

  // Load role-based data
  useEffect(() => {
    if (!user) {
      setDataLoading(false);
      return;
    }
    let cancelled = false;
    setDataLoading(true);
    setDataError("");
    const run = async () => {
      try {
        if (role === "STUDENT") {
          const [missionsData, eventsData] = await Promise.all([
            getStudentMissions(user.id),
            getPlannerEventsForStudent(user.id),
          ]);
          if (cancelled) return;
          setMissions(missionsData);
          setPlannerEvents(eventsData);
          const classes = await getStudentClasses(user.id);
          if (cancelled) return;
          const map: Record<string, string> = {};
          classes.forEach((c) => (map[c.classId] = c.className));
          setClassMap(map);
        } else if (role === "TEACHER") {
          const classesData = await getTeacherClasses(user.id);
          if (cancelled) return;
          setTeacherClasses(classesData);
          const map: Record<string, string> = {};
          classesData.forEach((c) => (map[c.id] = c.name));
          setClassMap(map);
          const missionArrays = await Promise.all(classesData.map((c) => getClassMissions(c.id)));
          if (cancelled) return;
          const allMissions = missionArrays.flat();
          setMissions(allMissions);
          const eventsData = await getPlannerEventsForTeacher(user.id);
          if (cancelled) return;
          setPlannerEvents(eventsData);
          const studentsData = await getStudentsForTeacher(user.id);
          if (cancelled) return;
          setTeacherStudents(studentsData);
        } else if (role === "PARENT") {
          const childrenData = await getStudentsForParent(user.id);
          if (cancelled) return;
          setChildren(childrenData);
          if (childrenData.length > 0 && !selectedChildId) {
            setSelectedChildId(childrenData[0].userId);
          }
        }
      } catch (e) {
        if (!cancelled) {
          setDataError(e instanceof Error ? e.message : "Failed to load data");
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [user?.id, role]);

  // Parent: when selectedChildId changes, load that child's missions and events (or clear if none selected)
  useEffect(() => {
    if (role !== "PARENT" || !user) return;
    if (!selectedChildId) {
      setMissions([]);
      setPlannerEvents([]);
      setClassMap({});
      return;
    }
    let cancelled = false;
    setDataLoading(true);
    const run = async () => {
      try {
        const [missionsData, eventsData] = await Promise.all([
          getStudentMissions(selectedChildId),
          getPlannerEventsForParent(user.id, selectedChildId),
        ]);
        if (cancelled) return;
        setMissions(missionsData);
        setPlannerEvents(eventsData);
        const classes = await getStudentClasses(selectedChildId);
        if (cancelled) return;
        const map: Record<string, string> = {};
        classes.forEach((c) => (map[c.classId] = c.className));
        setClassMap(map);
      } catch (e) {
        if (!cancelled) setDataError(e instanceof Error ? e.message : "Failed to load data");
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [role, user?.id, selectedChildId]);

  // Ensure selectedSubject is valid
  useEffect(() => {
    if (subjects.length > 0 && !selectedSubject) {
      setSelectedSubject(subjects[0]);
    }
  }, [subjects]);

  const handleAddTask = () => {
    if (!newTaskTitle || !selectedSubject) return;
    const task: StudyTask = {
      id: Date.now().toString(),
      title: newTaskTitle,
      day: newTaskDay,
      hour: Number(newTaskHour),
      subject: selectedSubject,
      completed: false,
    };
    addStudyTask(task);
    setShowAddModal(false);
    setNewTaskTitle("");
  };

  const openSubjectModal = (subject?: Subject) => {
    if (subject) {
      setEditingSubjectOldName(subject.name);
      setSubjectFormName(subject.name);
      setSubjectFormColor(subject.color);
    } else {
      setEditingSubjectOldName(null);
      setSubjectFormName("");
      setSubjectFormColor("#ef4444");
    }
    setShowSubjectModal(true);
  };

  const handleSaveSubject = () => {
    if (!subjectFormName.trim()) return;

    const newSub: Subject = { name: subjectFormName, color: subjectFormColor };

    if (editingSubjectOldName) {
      editSubject(editingSubjectOldName, newSub);
      // If we edited the currently selected subject in the task modal, update it
      if (selectedSubject?.name === editingSubjectOldName) {
        setSelectedSubject(newSub);
      }
    } else {
      addSubject(newSub);
      setSelectedSubject(newSub);
    }
    setShowSubjectModal(false);
  };

  const openEditEventModal = (ev: PlannerEvent) => {
    setEditingEvent(ev);
    setNewEventTitle(ev.title);
    setNewEventDay(ev.day);
    setNewEventHour(ev.hour);
    setNewEventEndHour(ev.endHour ?? null);
    setNewEventAllDay(ev.allDay ?? false);
    setNewEventType(ev.type);
    setNewEventClassId(ev.classId ?? "");
    setIsRecurringEvent(!ev.eventDate);
    setNewEventDate(ev.eventDate ?? formatDateISO(new Date()));
    setShowAddEventModal(true);
  };

  const handleSaveEvent = async () => {
    if (!newEventTitle.trim()) return;
    const oneTimeDate = !isRecurringEvent ? newEventDate : null;
    const dayForSave = oneTimeDate
      ? getDayString(new Date(oneTimeDate + "T12:00:00"))
      : newEventDay;
    const endHour = newEventAllDay ? null : (newEventEndHour ?? null);
    const hour = newEventAllDay ? 8 : newEventHour;
    if (editingEvent) {
      try {
        const updated = await updatePlannerEvent(editingEvent.id, {
          title: newEventTitle.trim(),
          day: dayForSave,
          hour,
          endHour,
          allDay: newEventAllDay,
          eventDate: oneTimeDate,
          ...(isParent && { type: newEventType }),
        });
        setPlannerEvents((prev) => prev.map((e) => (e.id === editingEvent.id ? updated : e)));
        setShowAddEventModal(false);
        setEditingEvent(null);
        setNewEventTitle("");
      } catch (e) {
        setDataError(e instanceof Error ? e.message : "Failed to update event");
      }
      return;
    }
    if (!user) return;
    if (isTeacher && !newEventClassId) return;
    if (isParent && !selectedChildId) return;
    try {
      const event = await createPlannerEvent({
        creatorId: user.id,
        classId: isTeacher ? newEventClassId : null,
        studentId: isParent ? selectedChildId : null,
        type: isTeacher ? "CLASS" : newEventType,
        title: newEventTitle.trim(),
        day: dayForSave,
        hour,
        endHour,
        allDay: newEventAllDay,
        eventDate: oneTimeDate,
      });
      setPlannerEvents((prev) => [event, ...prev]);
      setShowAddEventModal(false);
      setNewEventTitle("");
    } catch (e) {
      setDataError(e instanceof Error ? e.message : "Failed to create event");
    }
  };

  const handleDeletePlannerEvent = async () => {
    if (!editingEvent) return;
    if (!window.confirm("Delete this event?")) return;
    try {
      await deletePlannerEvent(editingEvent.id);
      setPlannerEvents((prev) => prev.filter((e) => e.id !== editingEvent.id));
      setShowAddEventModal(false);
      setEditingEvent(null);
      setNewEventTitle("");
    } catch (e) {
      setDataError(e instanceof Error ? e.message : "Failed to delete event");
    }
  };

  // --- NAVIGATION ---
  const handleNav = (direction: "PREV" | "NEXT") => {
    const newDate = new Date(currentDate);
    const sign = direction === "NEXT" ? 1 : -1;

    if (viewMode === "DAY") newDate.setDate(newDate.getDate() + sign);
    if (viewMode === "WEEK") newDate.setDate(newDate.getDate() + sign * 7);
    if (viewMode === "MONTH") newDate.setMonth(newDate.getMonth() + sign);
    if (viewMode === "YEAR") newDate.setFullYear(newDate.getFullYear() + sign);

    setCurrentDate(newDate);
  };

  const getHeaderText = () => {
    const options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" };
    if (viewMode === "DAY")
      return currentDate.toLocaleDateString("en-US", {
        ...options,
        day: "numeric",
        weekday: "short",
      });
    if (viewMode === "WEEK")
      return `Week of ${currentDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
    if (viewMode === "MONTH") return currentDate.toLocaleDateString("en-US", options);
    if (viewMode === "YEAR") return currentDate.getFullYear().toString();
    return "";
  };

  // --- Drag and Drop Handlers (Desktop) ---
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("taskId", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, day: string, hour: number) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("taskId");
    executeMove(taskId, day, hour);
  };

  const executeMove = (taskId: string, day: string, hour: number) => {
    const taskToMove = displayStudyPlan.find((t) => t.id === taskId);
    if (taskToMove) {
      deleteStudyTask(taskId);
      addStudyTask({ ...taskToMove, day, hour });
    }
  };

  /** Timed events that start at this slot (recurrent or one-time). All-day events are excluded. */
  const eventsAtForSlot = (day: string, hour: number, cellDate: Date) =>
    displayedPlannerEvents.filter(
      (e) =>
        !e.allDay &&
        e.hour === hour &&
        (e.eventDate ? e.eventDate === formatDateISO(cellDate) : e.day === day)
    );

  /** All-day events for this day/date (recurrent or one-time). */
  const allDayEventsForSlot = (day: string, cellDate: Date) =>
    displayedPlannerEvents.filter(
      (e) => e.allDay && (e.eventDate ? e.eventDate === formatDateISO(cellDate) : e.day === day)
    );

  const orderedClassIdsForColors = isTeacher
    ? teacherClasses.map((c) => c.id)
    : Object.keys(classMap).sort();

  const getEventColor = (ev: PlannerEvent) =>
    ev.type === "CLASS" && ev.classId
      ? getClassColor(ev.classId, orderedClassIdsForColors)
      : EVENT_TYPE_GREY;

  const deadlinesOnDate = (date: Date) => {
    const y = date.getFullYear();
    const m = date.getMonth();
    const d = date.getDate();
    return deadlines.filter((dl) => {
      const parsed = new Date(dl.dueDate);
      return parsed.getFullYear() === y && parsed.getMonth() === m && parsed.getDate() === d;
    });
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-6 relative">
      {dataError && (
        <div className="absolute top-2 left-2 right-2 z-30 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2 flex items-center justify-between">
          {dataError}
          <button onClick={() => setDataError("")} className="text-red-500 hover:underline">
            Dismiss
          </button>
        </div>
      )}
      {dataLoading && (
        <div className="absolute inset-0 bg-white/70 z-20 flex items-center justify-center">
          <span className="text-[#3e2723]/60 font-display">Loading...</span>
        </div>
      )}

      {/* Sidebar - Plan Overview / Legend */}
      <div className="hidden md:flex flex-col w-64 bg-white border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
        <div className="p-4 bg-[#f0f2f5] border-b border-[#3e2723]/10 flex flex-col gap-0.5">
          <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
            <CalendarRange size={16} /> {isStudent ? "Classes" : isTeacher ? "Classes" : "Planner"}
          </h3>
          {(isTeacher || isStudent || (isParent && selectedChildId)) && (
            <p className="text-xs text-[#3e2723]/70 font-medium">Filter by</p>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isStudent && (
            <>
              <div className="flex items-center justify-between mb-1 mt-1">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  My classes
                </div>
                {Object.keys(classMap).length > 0 && (
                  <div className="flex flex-nowrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.classIds };
                          Object.keys(classMap).forEach((id) => {
                            next[id] = true;
                          });
                          return { ...prev, classIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Select all
                    </button>
                    <span className="text-[#3e2723]/40">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.classIds };
                          Object.keys(classMap).forEach((id) => {
                            next[id] = false;
                          });
                          return { ...prev, classIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>
              {Object.entries(classMap).length === 0 ? (
                <p className="text-xs text-[#3e2723]/50">No classes yet</p>
              ) : (
                <div className="space-y-0.5">
                  {Object.entries(classMap)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([id, name]) => {
                      const checked = plannerEventFilters.classIds[id] !== false;
                      return (
                        <div
                          key={id}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setPlannerEventFilters((prev) => ({
                              ...prev,
                              classIds: { ...prev.classIds, [id]: !checked },
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setPlannerEventFilters((prev) => ({
                                ...prev,
                                classIds: { ...prev.classIds, [id]: !checked },
                              }));
                            }
                          }}
                          className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${checked ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                        >
                          <div
                            className="w-4 h-4 rounded-full flex-shrink-0 border border-white shadow-sm"
                            style={{
                              backgroundColor: getClassColor(id, Object.keys(classMap).sort()),
                              opacity: checked ? 0.9 : 0.5,
                            }}
                          />
                          <span
                            className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]"
                            title={name}
                          >
                            {name}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
              <div className="flex items-center justify-between mb-1 mt-4 pt-3 border-t border-[#3e2723]/10">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Event types
                </div>
                <div className="flex flex-nowrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: true,
                        sickDay: true,
                        doctorAppointment: true,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Select all
                  </button>
                  <span className="text-[#3e2723]/40">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: false,
                        sickDay: false,
                        doctorAppointment: false,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Clear all
                  </button>
                </div>
              </div>
              <div className="space-y-0.5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      extracurricular: !prev.extracurricular,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: !prev.extracurricular,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.extracurricular ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("EXTRACURRICULAR")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.sickDay ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("SICK_DAY")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      doctorAppointment: !prev.doctorAppointment,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        doctorAppointment: !prev.doctorAppointment,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.doctorAppointment ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("DOCTOR_APPOINTMENT")}
                  </span>
                </div>
              </div>
            </>
          )}
          {isTeacher && (
            <>
              <div className="flex items-center justify-between mb-1 mt-1">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Classes
                </div>
                <div className="flex flex-nowrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => {
                        const next = { ...prev.classIds };
                        teacherClasses.forEach((c) => {
                          next[c.id] = true;
                        });
                        return { ...prev, classIds: next };
                      })
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Select all
                  </button>
                  <span className="text-[#3e2723]/40">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => {
                        const next = { ...prev.classIds };
                        teacherClasses.forEach((c) => {
                          next[c.id] = false;
                        });
                        return { ...prev, classIds: next };
                      })
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Clear all
                  </button>
                </div>
              </div>
              <div className="space-y-0.5">
                {teacherClasses.map((c) => {
                  const color = getClassColor(
                    c.id,
                    teacherClasses.map((x) => x.id)
                  );
                  const checked = plannerEventFilters.classIds[c.id] !== false;
                  return (
                    <div
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setPlannerEventFilters((prev) => ({
                          ...prev,
                          classIds: { ...prev.classIds, [c.id]: !checked },
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setPlannerEventFilters((prev) => ({
                            ...prev,
                            classIds: { ...prev.classIds, [c.id]: !checked },
                          }));
                        }
                      }}
                      className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${checked ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                    >
                      <div
                        className="w-4 h-4 rounded-full flex-shrink-0 border border-white shadow-sm"
                        style={{ backgroundColor: color, opacity: checked ? 0.9 : 0.5 }}
                      />
                      <span
                        className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]"
                        title={c.name}
                      >
                        {c.name}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between mb-1 mt-4 pt-3 border-t border-[#3e2723]/10">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Event types
                </div>
                <div className="flex flex-nowrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: true,
                        sickDay: true,
                        doctorAppointment: true,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Select all
                  </button>
                  <span className="text-[#3e2723]/40">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: false,
                        sickDay: false,
                        doctorAppointment: false,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Clear all
                  </button>
                </div>
              </div>
              <div className="space-y-0.5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      extracurricular: !prev.extracurricular,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: !prev.extracurricular,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.extracurricular ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("EXTRACURRICULAR")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.sickDay ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("SICK_DAY")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      doctorAppointment: !prev.doctorAppointment,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        doctorAppointment: !prev.doctorAppointment,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.doctorAppointment ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("DOCTOR_APPOINTMENT")}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between mb-1 mt-4 pt-3 border-t border-[#3e2723]/10">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Students
                </div>
                {teacherStudents.length > 0 && (
                  <div className="flex flex-nowrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.studentIds };
                          teacherStudents.forEach((s) => {
                            next[s.userId] = true;
                          });
                          return { ...prev, studentIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Select all
                    </button>
                    <span className="text-[#3e2723]/40">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.studentIds };
                          teacherStudents.forEach((s) => {
                            next[s.userId] = false;
                          });
                          return { ...prev, studentIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>
              <div className="space-y-0.5">
                {teacherStudents.map((s) => {
                  const checked = plannerEventFilters.studentIds[s.userId] !== false;
                  return (
                    <div
                      key={s.userId}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setPlannerEventFilters((prev) => ({
                          ...prev,
                          studentIds: { ...prev.studentIds, [s.userId]: !checked },
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setPlannerEventFilters((prev) => ({
                            ...prev,
                            studentIds: { ...prev.studentIds, [s.userId]: !checked },
                          }));
                        }
                      }}
                      className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${checked ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                    >
                      <div className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center bg-[#3e2723]/10 text-[#3e2723]/70">
                        <User size={10} strokeWidth={2.5} />
                      </div>
                      <span
                        className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]"
                        title={s.name}
                      >
                        {s.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {isParent && selectedChildId && (
            <>
              <div className="flex items-center justify-between mb-1 mt-1">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Child&apos;s classes
                </div>
                {Object.keys(classMap).length > 0 && (
                  <div className="flex flex-nowrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.classIds };
                          Object.keys(classMap).forEach((id) => {
                            next[id] = true;
                          });
                          return { ...prev, classIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Select all
                    </button>
                    <span className="text-[#3e2723]/40">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPlannerEventFilters((prev) => {
                          const next = { ...prev.classIds };
                          Object.keys(classMap).forEach((id) => {
                            next[id] = false;
                          });
                          return { ...prev, classIds: next };
                        })
                      }
                      className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>
              {Object.entries(classMap).length === 0 ? (
                <p className="text-xs text-[#3e2723]/50">No classes yet</p>
              ) : (
                <div className="space-y-0.5">
                  {Object.entries(classMap)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([id, name]) => {
                      const checked = plannerEventFilters.classIds[id] !== false;
                      return (
                        <div
                          key={id}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setPlannerEventFilters((prev) => ({
                              ...prev,
                              classIds: { ...prev.classIds, [id]: !checked },
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setPlannerEventFilters((prev) => ({
                                ...prev,
                                classIds: { ...prev.classIds, [id]: !checked },
                              }));
                            }
                          }}
                          className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${checked ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                        >
                          <div
                            className="w-4 h-4 rounded-full flex-shrink-0 border border-white shadow-sm"
                            style={{
                              backgroundColor: getClassColor(id, Object.keys(classMap).sort()),
                              opacity: checked ? 0.9 : 0.5,
                            }}
                          />
                          <span
                            className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]"
                            title={name}
                          >
                            {name}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
              <div className="flex items-center justify-between mb-1 mt-4 pt-3 border-t border-[#3e2723]/10">
                <div className="text-xs font-bold text-[#3e2723] uppercase tracking-wide">
                  Event types
                </div>
                <div className="flex flex-nowrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: true,
                        sickDay: true,
                        doctorAppointment: true,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Select all
                  </button>
                  <span className="text-[#3e2723]/40">|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: false,
                        sickDay: false,
                        doctorAppointment: false,
                      }))
                    }
                    className="text-[#001d3d] hover:underline font-medium whitespace-nowrap"
                  >
                    Clear all
                  </button>
                </div>
              </div>
              <div className="space-y-0.5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      extracurricular: !prev.extracurricular,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        extracurricular: !prev.extracurricular,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.extracurricular ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("EXTRACURRICULAR")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({ ...prev, sickDay: !prev.sickDay }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.sickDay ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("SICK_DAY")}
                  </span>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setPlannerEventFilters((prev) => ({
                      ...prev,
                      doctorAppointment: !prev.doctorAppointment,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPlannerEventFilters((prev) => ({
                        ...prev,
                        doctorAppointment: !prev.doctorAppointment,
                      }));
                    }
                  }}
                  className={`flex items-center gap-3 cursor-pointer rounded-lg py-1.5 px-2 -mx-2 transition-colors ${plannerEventFilters.doctorAppointment ? "bg-[#3e2723]/5" : "opacity-60 hover:opacity-80"}`}
                >
                  <div
                    className="w-4 h-4 rounded-full flex-shrink-0 border border-gray-300 shadow-sm"
                    style={{
                      backgroundColor: `${EVENT_TYPE_GREY}99`,
                      borderColor: EVENT_TYPE_GREY,
                    }}
                  />
                  <span className="font-bold text-[#3e2723] text-sm truncate max-w-[160px]">
                    {formatEventTypeLabel("DOCTOR_APPOINTMENT")}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="p-4 border-t border-[#3e2723]/10 space-y-2">
          {isStudent && canAddTask && (
            <>
              <button
                onClick={() => openSubjectModal()}
                className="w-full py-2 bg-white border border-[#3e2723]/20 text-[#3e2723] rounded-xl font-bold font-display hover:bg-slate-50 flex items-center justify-center gap-2 text-sm"
              >
                <Plus size={16} /> New Subject
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="w-full py-3 bg-[#001d3d] text-white rounded-xl font-bold font-display shadow-md hover:bg-[#002855] flex items-center justify-center gap-2"
              >
                <Plus size={18} /> Add Task
              </button>
            </>
          )}
          {canAddEvent && (
            <button
              onClick={() => {
                setEditingEvent(null);
                setIsRecurringEvent(true);
                setNewEventDate(formatDateISO(new Date()));
                setNewEventEndHour(defaultEndHour(9));
                setNewEventAllDay(false);
                setShowAddEventModal(true);
              }}
              className="w-full py-3 bg-[#001d3d] text-white rounded-xl font-bold font-display shadow-md hover:bg-[#002855] flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add Event
            </button>
          )}
        </div>
      </div>

      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col bg-white rounded-3xl border border-[#3e2723]/10 overflow-hidden shadow-sm min-w-0">
        {/* Calendar Header with View Switcher */}
        <div className="px-6 py-4 border-b border-[#3e2723]/10 flex flex-col md:flex-row justify-between items-center bg-white sticky top-0 z-20 gap-4">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
            {isParent && children.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#3e2723]/70">Child:</span>
                <select
                  value={selectedChildId ?? ""}
                  onChange={(e) => setSelectedChildId(e.target.value || null)}
                  className="rounded-xl border border-[#3e2723]/20 bg-white px-3 py-2 text-sm font-medium text-[#3e2723] min-w-[140px]"
                >
                  {children.map((child) => (
                    <option key={child.userId} value={child.userId}>
                      {child.name || child.email || "Child"}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-center gap-4">
              <div className="flex items-center bg-[#f0f2f5] rounded-xl p-1">
                <button
                  onClick={() => setViewMode("DAY")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === "DAY" ? "bg-white shadow-sm text-[#001d3d]" : "text-[#3e2723]/60"}`}
                >
                  Day
                </button>
                <button
                  onClick={() => setViewMode("WEEK")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === "WEEK" ? "bg-white shadow-sm text-[#001d3d]" : "text-[#3e2723]/60"}`}
                >
                  Week
                </button>
                <button
                  onClick={() => setViewMode("MONTH")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === "MONTH" ? "bg-white shadow-sm text-[#001d3d]" : "text-[#3e2723]/60"}`}
                >
                  Month
                </button>
                <button
                  onClick={() => setViewMode("YEAR")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === "YEAR" ? "bg-white shadow-sm text-[#001d3d]" : "text-[#3e2723]/60"}`}
                >
                  Year
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleNav("PREV")}
                  className="p-2 hover:bg-slate-100 rounded-full"
                >
                  <ChevronLeft size={20} />
                </button>
                <h2 className="text-lg font-bold text-[#3e2723] font-display w-32 text-center">
                  {getHeaderText()}
                </h2>
                <button
                  onClick={() => handleNav("NEXT")}
                  className="p-2 hover:bg-slate-100 rounded-full"
                >
                  <ChevronRight size={20} />
                </button>
                <button
                  onClick={() => {
                    setCurrentDate(new Date());
                    setViewMode("DAY");
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#001d3d] text-white hover:bg-[#002855] transition-colors"
                >
                  Today
                </button>
              </div>
            </div>
          </div>
          {canAddEvent && (
            <button
              onClick={() => {
                setEditingEvent(null);
                setIsRecurringEvent(true);
                setNewEventDate(formatDateISO(new Date()));
                setNewEventEndHour(defaultEndHour(9));
                setNewEventAllDay(false);
                setShowAddEventModal(true);
              }}
              className="md:hidden p-2 bg-[#001d3d] text-white rounded-lg"
            >
              <Plus size={20} />
            </button>
          )}
        </div>

        {/* --- VIEW CONTENT --- */}
        <div className="flex-1 overflow-y-auto flex flex-col relative">
          {isParent && children.length === 0 && !dataLoading && (
            <div className="p-6 text-center text-[#3e2723]/70 font-display">
              <p className="font-bold">No children linked</p>
              <p className="text-sm mt-1">
                Add a child from your dashboard to view their schedule and add events here.
              </p>
            </div>
          )}

          {/* DAY VIEW */}
          {!(isParent && children.length === 0) && viewMode === "DAY" && (
            <div className="p-4 max-w-2xl mx-auto w-full">
              {deadlinesOnDate(currentDate).length > 0 && (
                <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-xs font-bold text-amber-800 uppercase mb-2 flex items-center gap-1">
                    <Flag size={12} /> Deadlines today
                  </p>
                  <ul className="space-y-1">
                    {deadlinesOnDate(currentDate).map((dl) => (
                      <li key={dl.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedDeadline(dl)}
                          className="text-left w-full text-sm font-medium text-[#3e2723] hover:text-[#001d3d] hover:underline cursor-pointer rounded px-1 -mx-1 py-0.5"
                        >
                          {dl.title}
                          {dl.className ? ` (${dl.className})` : ""}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {(() => {
                const allDayEvents = allDayEventsForSlot(getDayString(currentDate), currentDate);
                const hasSickDay = allDayEvents.some((e) => e.type === "SICK_DAY");
                return allDayEvents.length > 0 ? (
                  <div
                    className={`mb-4 p-3 rounded-xl border ${hasSickDay ? "bg-rose-50 border-rose-200" : "bg-sky-50 border-sky-200"}`}
                  >
                    <p
                      className={`text-xs font-bold uppercase mb-2 flex items-center gap-1 ${hasSickDay ? "text-rose-800" : "text-sky-800"}`}
                    >
                      <CalendarRange size={12} />
                      {hasSickDay ? "All day events · Student(s) sick today" : "All day events"}
                    </p>
                    <ul className="space-y-1">
                      {allDayEvents.map((ev) => {
                        const evColor = getEventColor(ev);
                        return (
                          <li
                            key={ev.id}
                            className="flex items-center justify-between gap-2 rounded-xl border-l-4 px-4 py-3 shadow-sm hover:shadow transition-shadow"
                            style={{ borderLeftColor: evColor, backgroundColor: `${evColor}18` }}
                          >
                            <button
                              type="button"
                              onClick={() => canAddEvent && openEditEventModal(ev)}
                              className="flex-1 text-left min-w-0"
                            >
                              <p className="text-sm font-bold text-[#3e2723]">{ev.title}</p>
                              <span className="text-[10px] text-[#3e2723]/60 block mt-0.5">
                                {formatEventTypeLabel(ev.type)}
                              </span>
                              {ev.studentId && studentNameById.get(ev.studentId) && (
                                <span className="text-[10px] text-[#3e2723]/50 block mt-0.5">
                                  {studentNameById.get(ev.studentId)}
                                </span>
                              )}
                            </button>
                            {canEditEvent(ev) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEventModal(ev);
                                }}
                                className="p-1.5 bg-white rounded-lg shadow-sm hover:bg-slate-50 hover:text-[#001d3d] transition-colors flex-shrink-0"
                                title="Edit event"
                              >
                                <Pencil size={12} />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null;
              })()}
              <div className="relative">
                <div
                  className="grid gap-0"
                  style={{
                    gridTemplateColumns: "4rem 1fr",
                    gridTemplateRows: `repeat(${HOURS.length}, 80px)`,
                  }}
                >
                  {HOURS.map((hour, hourIndex) => {
                    const dayStr = getDayString(currentDate);
                    return (
                      <React.Fragment key={hour}>
                        <div
                          className="pr-2 text-right font-bold text-[#3e2723]/40 text-sm pt-2"
                          style={{ gridRow: hourIndex + 1, gridColumn: 1 }}
                        >
                          {hour > 12 ? `${hour - 12} PM` : `${hour} ${hour === 12 ? "PM" : "AM"}`}
                        </div>
                        <div
                          className="rounded-lg border-2 border-dashed border-[#3e2723]/5 p-2 relative min-h-[80px]"
                          style={{ gridRow: hourIndex + 1, gridColumn: 2 }}
                        >
                          {(() => {
                            const task = displayStudyPlan.find(
                              (t) => t.day === dayStr && t.hour === hour
                            );
                            const events = eventsAtForSlot(dayStr, hour, currentDate);
                            const hasContent = task || events.length > 0;
                            return (
                              <>
                                {task && (
                                  <div
                                    className="absolute inset-0 bg-[#f0f2f5] rounded-lg m-1 border-l-4 p-3 shadow-sm flex flex-col justify-center"
                                    style={{ borderLeftColor: task.subject.color }}
                                  >
                                    <p className="font-bold text-[#3e2723]">{task.title}</p>
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#3e2723]/60 w-fit mt-1">
                                      {task.subject.name}
                                    </span>
                                    {canAddTask && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteStudyTask(task.id);
                                        }}
                                        className="absolute top-1 right-1 p-1 bg-white rounded-full shadow-sm hover:text-red-500"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                )}
                                {!hasContent && canAddEvent && (
                                  <div
                                    onClick={() => {
                                      setEditingEvent(null);
                                      setIsRecurringEvent(true);
                                      setNewEventDate(formatDateISO(new Date()));
                                      setNewEventEndHour(defaultEndHour(hour));
                                      setNewEventAllDay(false);
                                      setNewEventDay(dayStr);
                                      setNewEventHour(hour);
                                      setShowAddEventModal(true);
                                    }}
                                    className="absolute inset-0 cursor-pointer hover:bg-slate-50 transition-colors flex items-center justify-center opacity-0 hover:opacity-100 rounded-lg"
                                  >
                                    <Plus className="text-[#3e2723]/20" />
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
                {/* Event overlay: one wrapper per hour, events side-by-side (avoids overlap) */}
                <div
                  className="absolute inset-0 grid gap-0 pointer-events-none"
                  style={{
                    gridTemplateColumns: "4rem 1fr",
                    gridTemplateRows: `repeat(${HOURS.length}, 80px)`,
                  }}
                >
                  {HOURS.map((hour) => {
                    const events = eventsAtForSlot(getDayString(currentDate), hour, currentDate);
                    const rowIndex = HOURS.indexOf(hour) + 1;
                    return (
                      <div
                        key={hour}
                        className="flex gap-2 m-2 min-w-0 overflow-visible pointer-events-none"
                        style={{
                          gridRow: `${rowIndex} / span 1`,
                          gridColumn: 2,
                        }}
                      >
                        {events.map((ev) => {
                          const evColor = getEventColor(ev);
                          const spanHours =
                            ev.endHour != null && ev.endHour > ev.hour ? ev.endHour - ev.hour : 1;
                          return (
                            <div
                              key={ev.id}
                              role={canAddEvent ? "button" : undefined}
                              tabIndex={canAddEvent ? 0 : undefined}
                              onClick={canAddEvent ? () => openEditEventModal(ev) : undefined}
                              onKeyDown={
                                canAddEvent
                                  ? (e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        openEditEventModal(ev);
                                      }
                                    }
                                  : undefined
                              }
                              className="relative flex-1 min-w-0 rounded-lg border-l-4 p-2 flex flex-col justify-center group/ev pointer-events-auto overflow-hidden"
                              style={{
                                height: `${spanHours * 80}px`,
                                borderLeftColor: evColor,
                                backgroundColor: `${evColor}20`,
                              }}
                            >
                              <p
                                className="text-xs font-bold text-[#3e2723] truncate"
                                title={ev.title}
                              >
                                {ev.title}
                              </p>
                              <span className="text-[10px] text-[#3e2723]/60 block truncate">
                                <span className="block">{formatEventTypeLabel(ev.type)}</span>
                                {formatEventTime(ev)}
                              </span>
                              {ev.studentId && studentNameById.get(ev.studentId) && (
                                <span className="text-[10px] text-[#3e2723]/50 block mt-0.5 truncate">
                                  {studentNameById.get(ev.studentId)}
                                </span>
                              )}
                              {canEditEvent(ev) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditEventModal(ev);
                                  }}
                                  className="absolute top-1 right-1 p-1 bg-white rounded shadow-sm opacity-0 group-hover/ev:opacity-100 hover:text-[#001d3d]"
                                  title="Edit event"
                                >
                                  <Pencil size={12} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* WEEK VIEW - single grid template for aligned columns */}
          {!(isParent && children.length === 0) && viewMode === "WEEK" && (
            <div className="flex-1 flex flex-col min-w-[800px]">
              <div
                className="grid border-b border-[#3e2723]/10 sticky top-0 bg-white z-10"
                style={{ gridTemplateColumns: "4rem repeat(7, 1fr)" }}
              >
                <div className="border-r border-[#3e2723]/10 bg-gray-50 min-w-0" />
                {DAYS.map((day, dayIndex) => {
                  const weekStart = getMonday(currentDate);
                  const dayDate = new Date(weekStart);
                  dayDate.setDate(weekStart.getDate() + dayIndex);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setCurrentDate(dayDate);
                        setViewMode("DAY");
                      }}
                      className={`py-3 text-center border-[#3e2723]/10 bg-gray-50 hover:bg-slate-100 transition-colors cursor-pointer min-w-0 ${dayIndex < DAYS.length - 1 ? "border-r" : ""}`}
                    >
                      <p className="text-xs font-bold text-[#3e2723]/40 uppercase mb-1">{day}</p>
                      <p className="text-[10px] text-[#3e2723]/50">{dayDate.getDate()}</p>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const weekStart = getMonday(currentDate);
                const hasAllDay = DAYS.some((day) => {
                  const cellDate = new Date(weekStart);
                  cellDate.setDate(weekStart.getDate() + DAYS.indexOf(day));
                  return allDayEventsForSlot(day, cellDate).length > 0;
                });
                return hasAllDay ? (
                  <div
                    className="grid border-b border-[#3e2723]/10 bg-slate-50/80"
                    style={{ gridTemplateColumns: "4rem repeat(7, 1fr)" }}
                  >
                    <div className="border-r border-[#3e2723]/10 text-[10px] text-[#3e2723]/50 font-bold py-2.5 px-2 text-right flex items-center justify-end min-w-0">
                      All day
                    </div>
                    {DAYS.map((day, dayIndex) => {
                      const cellDate = new Date(weekStart);
                      cellDate.setDate(weekStart.getDate() + dayIndex);
                      const allDay = allDayEventsForSlot(day, cellDate);
                      return (
                        <div
                          key={day}
                          className={`p-2 min-h-[52px] flex flex-col gap-1.5 min-w-0 ${dayIndex < DAYS.length - 1 ? "border-r border-[#3e2723]/10" : ""}`}
                        >
                          {allDay.map((ev) => {
                            const evColor = getEventColor(ev);
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => openEditEventModal(ev)}
                                className="w-full text-left rounded-lg border-l-4 py-2 px-3 shadow-sm hover:shadow transition-shadow focus:outline-none focus:ring-2 focus:ring-[#001d3d]/20 focus:ring-offset-1"
                                style={{
                                  borderLeftColor: evColor,
                                  backgroundColor: `${evColor}15`,
                                }}
                                title={`${ev.title} · ${formatEventTypeLabel(ev.type)}`}
                              >
                                <p className="text-xs font-bold text-[#3e2723] truncate">
                                  {ev.title}
                                </p>
                                <p className="text-[10px] text-[#3e2723]/60 mt-0.5">
                                  {formatEventTypeLabel(ev.type)}
                                </p>
                                {ev.studentId && studentNameById.get(ev.studentId) && (
                                  <p className="text-[10px] text-[#3e2723]/50 mt-0.5">
                                    {studentNameById.get(ev.studentId)}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ) : null;
              })()}
              {(() => {
                const weekStart = getMonday(currentDate);
                const hasDeadlinesInWeek = DAYS.some((_, dayIndex) => {
                  const d = new Date(weekStart);
                  d.setDate(weekStart.getDate() + dayIndex);
                  return deadlinesOnDate(d).length > 0;
                });
                if (!hasDeadlinesInWeek) return null;
                return (
                  <div
                    className="grid border-b border-[#3e2723]/10 bg-amber-50/80"
                    style={{ gridTemplateColumns: "4rem repeat(7, 1fr)" }}
                  >
                    <div className="border-r border-[#3e2723]/10 text-[10px] text-amber-800 font-bold py-2.5 px-2 text-right flex items-center justify-end gap-1 min-w-0">
                      <Flag size={12} /> Deadlines
                    </div>
                    {DAYS.map((day, dayIndex) => {
                      const cellDate = new Date(weekStart);
                      cellDate.setDate(weekStart.getDate() + dayIndex);
                      const dayDeadlines = deadlinesOnDate(cellDate);
                      return (
                        <div
                          key={day}
                          className={`p-2 min-h-[52px] flex flex-col gap-1.5 min-w-0 ${dayIndex < DAYS.length - 1 ? "border-r border-[#3e2723]/10" : ""}`}
                        >
                          {dayDeadlines.map((dl) => (
                            <div
                              key={dl.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedDeadline(dl)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedDeadline(dl);
                                }
                              }}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 cursor-pointer hover:bg-amber-100 hover:border-amber-300 transition-colors"
                              title={dl.className ? `${dl.title} (${dl.className})` : dl.title}
                            >
                              <p className="text-[10px] font-medium text-[#3e2723] truncate">
                                {dl.title}
                                {dl.className ? ` (${dl.className})` : ""}
                              </p>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              <div className="flex-1 relative min-h-0 min-w-0">
                <div
                  className="grid gap-0 w-full"
                  style={{
                    gridTemplateColumns: "4rem repeat(7, 1fr)",
                    gridTemplateRows: `repeat(${HOURS.length}, 96px)`,
                  }}
                >
                  {HOURS.map((hour, hourIndex) => {
                    const weekStart = getMonday(currentDate);
                    return (
                      <React.Fragment key={hour}>
                        <div
                          className="border-b border-r border-[#3e2723]/10 text-xs text-[#3e2723]/40 font-bold p-2 text-right bg-gray-50/50"
                          style={{ gridRow: hourIndex + 1, gridColumn: 1 }}
                        >
                          {hour > 12 ? `${hour - 12} PM` : `${hour} ${hour === 12 ? "PM" : "AM"}`}
                        </div>
                        {DAYS.map((day) => {
                          const dayIndex = DAYS.indexOf(day);
                          const cellDate = new Date(weekStart);
                          cellDate.setDate(weekStart.getDate() + dayIndex);
                          const task = displayStudyPlan.find(
                            (t) => t.day === day && t.hour === hour
                          );
                          const hasContent = !!task;
                          return (
                            <div
                              key={`${day}-${hour}`}
                              data-day={day}
                              data-hour={hour}
                              className={`border-b p-1 relative transition-colors ${dayIndex < DAYS.length - 1 ? "border-r border-[#3e2723]/10" : ""} ${canAddEvent || canAddTask ? "group hover:bg-slate-50 cursor-pointer" : ""}`}
                              style={{ gridRow: hourIndex + 1, gridColumn: dayIndex + 2 }}
                              onDragOver={canAddTask ? handleDragOver : undefined}
                              onDrop={canAddTask ? (e) => handleDrop(e, day, hour) : undefined}
                              onClick={() => {
                                if (canAddEvent && !hasContent) {
                                  setEditingEvent(null);
                                  setIsRecurringEvent(true);
                                  setNewEventDate(formatDateISO(new Date()));
                                  setNewEventEndHour(defaultEndHour(hour));
                                  setNewEventAllDay(false);
                                  setNewEventDay(day);
                                  setNewEventHour(hour);
                                  setShowAddEventModal(true);
                                }
                                if (canAddTask && !task) {
                                  setNewTaskDay(day);
                                  setNewTaskHour(hour);
                                  setShowAddModal(true);
                                }
                              }}
                            >
                              {!hasContent && (canAddEvent || canAddTask) && (
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
                                  <Plus size={20} className="text-[#001d3d]/20" />
                                </div>
                              )}
                              {task && (
                                <div
                                  draggable={canAddTask}
                                  onDragStart={
                                    canAddTask ? (e) => handleDragStart(e, task.id) : undefined
                                  }
                                  className="w-full h-full rounded-md p-2 shadow-sm overflow-hidden relative group/task cursor-grab active:cursor-grabbing"
                                  style={{
                                    backgroundColor: `${task.subject.color}20`,
                                    borderLeft: `4px solid ${task.subject.color}`,
                                  }}
                                >
                                  <p
                                    className="text-xs font-bold truncate"
                                    style={{ color: task.subject.color }}
                                  >
                                    {task.title}
                                  </p>
                                  <p className="text-[10px] opacity-60 font-medium truncate">
                                    {task.subject.name}
                                  </p>
                                  {canAddTask && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteStudyTask(task.id);
                                      }}
                                      className="absolute top-1 right-1 p-1 bg-white rounded-full shadow-sm opacity-0 group-hover/task:opacity-100 hover:text-red-500"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </div>
                {/* Week event overlay: sub-columns per (day, hour) so overlapping events are side-by-side */}
                {(() => {
                  const weekStart = getMonday(currentDate);
                  const slotCounts: number[][] = DAYS.map((day, dayIndex) => {
                    const cellDate = new Date(weekStart);
                    cellDate.setDate(weekStart.getDate() + dayIndex);
                    return HOURS.map(
                      (hour, hourIndex) => eventsAtForSlot(day, hour, cellDate).length
                    );
                  });
                  const maxOverlap = Math.min(Math.max(1, ...slotCounts.flatMap((row) => row)), 4);
                  const overlayEvents: {
                    ev: PlannerEvent;
                    dayIndex: number;
                    hourIndex: number;
                    spanHours: number;
                    subColIndex: number;
                    slotEventCount: number;
                  }[] = [];
                  DAYS.forEach((day, dayIndex) => {
                    const cellDate = new Date(weekStart);
                    cellDate.setDate(weekStart.getDate() + dayIndex);
                    HOURS.forEach((hour, hourIndex) => {
                      const slotEvents = eventsAtForSlot(day, hour, cellDate);
                      slotEvents.forEach((ev, subColIndex) => {
                        const spanHours =
                          ev.endHour != null && ev.endHour > ev.hour ? ev.endHour - ev.hour : 1;
                        overlayEvents.push({
                          ev,
                          dayIndex,
                          hourIndex,
                          spanHours,
                          subColIndex,
                          slotEventCount: slotEvents.length,
                        });
                      });
                    });
                  });
                  return (
                    <div
                      className="absolute inset-0 grid gap-0 pointer-events-none"
                      style={{
                        gridTemplateColumns: `4rem repeat(${7 * maxOverlap}, 1fr)`,
                        gridTemplateRows: `repeat(${HOURS.length}, 96px)`,
                      }}
                    >
                      {overlayEvents.map(
                        ({ ev, dayIndex, hourIndex, spanHours, subColIndex, slotEventCount }) => {
                          const evColor = getEventColor(ev);
                          const gridColumn =
                            slotEventCount === 1
                              ? `${2 + dayIndex * maxOverlap} / span ${maxOverlap}`
                              : 2 + dayIndex * maxOverlap + subColIndex;
                          return (
                            <div
                              key={ev.id}
                              role={canAddEvent ? "button" : undefined}
                              tabIndex={canAddEvent ? 0 : undefined}
                              onClick={canAddEvent ? () => openEditEventModal(ev) : undefined}
                              onKeyDown={
                                canAddEvent
                                  ? (e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        openEditEventModal(ev);
                                      }
                                    }
                                  : undefined
                              }
                              className="relative m-1 rounded border-l-2 p-1.5 flex flex-col justify-center min-w-0 min-h-0 overflow-hidden pointer-events-auto group/ev"
                              style={{
                                gridRow: `${hourIndex + 1} / span ${spanHours}`,
                                gridColumn,
                                borderLeftColor: evColor,
                                backgroundColor: `${evColor}20`,
                              }}
                            >
                              <p
                                className="text-[10px] font-bold truncate text-[#3e2723]"
                                title={ev.title}
                              >
                                {ev.title}
                              </p>
                              <span className="text-[9px] text-[#3e2723]/60 block truncate">
                                <span className="block">{formatEventTypeLabel(ev.type)}</span>
                                {formatEventTime(ev)}
                              </span>
                              {ev.studentId && studentNameById.get(ev.studentId) && (
                                <span className="text-[9px] text-[#3e2723]/50 block mt-0.5 truncate">
                                  {studentNameById.get(ev.studentId)}
                                </span>
                              )}
                              {canEditEvent(ev) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditEventModal(ev);
                                  }}
                                  className="absolute top-0.5 right-0.5 p-0.5 bg-white rounded opacity-0 group-hover/ev:opacity-100 hover:text-[#001d3d]"
                                  title="Edit event"
                                >
                                  <Pencil size={10} />
                                </button>
                              )}
                            </div>
                          );
                        }
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {!(isParent && children.length === 0) && viewMode === "MONTH" && (
            <div className="p-4 h-full">
              <div className="grid grid-cols-7 gap-1 h-full">
                {DAYS.map((d) => (
                  <div
                    key={d}
                    className="text-center text-xs font-bold text-[#3e2723]/40 uppercase py-2 bg-gray-50 rounded-t-lg"
                  >
                    {d}
                  </div>
                ))}
                {(() => {
                  const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
                  const monthEnd = new Date(
                    currentDate.getFullYear(),
                    currentDate.getMonth() + 1,
                    0
                  );
                  const startDay = monthStart.getDay() === 0 ? 6 : monthStart.getDay() - 1; // Adjust for Mon start if needed, but our DAYS array is Mon-Sun? No, default JS is Sun=0.
                  // Our DAYS array is Mon..Sun.
                  // If Mon=0, Tue=1...
                  // JS getDay(): Sun=0, Mon=1...
                  // Let's align to Sunday start for standard calendar grid visual, but header says Mon..Sun.
                  // Let's stick to standard grid logic.

                  const grid = [];
                  // Blanks
                  for (let i = 0; i < (startDay === -1 ? 6 : startDay); i++) {
                    grid.push(<div key={`blank-${i}`} className="bg-gray-50/50 rounded-lg"></div>);
                  }

                  for (let d = 1; d <= monthEnd.getDate(); d++) {
                    const currentDayDate = new Date(
                      currentDate.getFullYear(),
                      currentDate.getMonth(),
                      d
                    );
                    const dayStr = getDayString(currentDayDate);
                    const dailyTasks = displayStudyPlan.filter((t) => t.day === dayStr);
                    const dayDeadlines = deadlinesOnDate(currentDayDate);
                    const dayEvents = displayedPlannerEvents.filter((e) =>
                      e.eventDate ? e.eventDate === formatDateISO(currentDayDate) : e.day === dayStr
                    );

                    grid.push(
                      <div
                        key={d}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setCurrentDate(
                            new Date(currentDate.getFullYear(), currentDate.getMonth(), d)
                          );
                          setViewMode("DAY");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setCurrentDate(
                              new Date(currentDate.getFullYear(), currentDate.getMonth(), d)
                            );
                            setViewMode("DAY");
                          }
                        }}
                        className="bg-white border border-[#3e2723]/10 rounded-lg p-2 min-h-[80px] overflow-hidden flex flex-col gap-1 relative hover:border-[#001d3d] transition-colors cursor-pointer"
                      >
                        <span
                          className={`text-sm font-bold ${d === new Date().getDate() && currentDate.getMonth() === new Date().getMonth() ? "bg-[#001d3d] text-white w-6 h-6 flex items-center justify-center rounded-full" : "text-[#3e2723]"}`}
                        >
                          {d}
                        </span>
                        {dayDeadlines.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDeadline(dayDeadlines[0]);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedDeadline(dayDeadlines[0]);
                              }
                            }}
                            className="flex items-center gap-0.5 text-amber-600 hover:text-amber-700 cursor-pointer"
                            title={dayDeadlines.map((dl) => dl.title).join(", ")}
                          >
                            <Flag size={10} />{" "}
                            <span className="text-[9px] font-medium">{dayDeadlines.length}</span>
                          </button>
                        )}
                        <div className="flex flex-wrap gap-1 mt-1">
                          {dailyTasks.map((t) => (
                            <div
                              key={t.id}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: t.subject.color }}
                              title={`${t.title} (${t.hour}:00)`}
                            ></div>
                          ))}
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: getEventColor(ev) }}
                              title={`${ev.title} (${formatEventTypeLabel(ev.type)})`}
                            />
                          ))}
                          {(dailyTasks.length > 0 || dayEvents.length > 0) && (
                            <span className="text-[10px] text-gray-400">
                              +{dailyTasks.length + dayEvents.length}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return grid;
                })()}
              </div>
            </div>
          )}

          {/* YEAR VIEW */}
          {!(isParent && children.length === 0) && viewMode === "YEAR" && (
            <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {Array.from({ length: 12 }, (_, i) => {
                const monthDate = new Date(currentDate.getFullYear(), i, 1);
                const monthName = monthDate.toLocaleDateString("en-US", { month: "long" });

                // Calculate busy-ness (total tasks occurring in this month)
                // Since schedule is weekly recurring, every month is roughly equally busy,
                // but we can visualize the pattern of weekdays.

                return (
                  <div
                    key={i}
                    className="bg-white border border-[#3e2723]/10 rounded-xl p-4 hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => {
                      setCurrentDate(monthDate);
                      setViewMode("MONTH");
                    }}
                  >
                    <h4 className="font-bold text-[#001d3d] mb-2">{monthName}</h4>
                    <div className="grid grid-cols-7 gap-0.5">
                      {Array.from({ length: 35 }, (_, d) => (
                        <div
                          key={d}
                          className={`w-full h-1.5 rounded-sm ${d % 7 > 4 ? "bg-gray-100" : "bg-[#001d3d]/10"}`}
                        ></div> // Dummy visual for year view
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Event Modal (Teacher / Parent) */}
      {showAddEventModal && canAddEvent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            {(() => {
              const isReadOnlyEvent = !!editingEvent && !canEditEvent(editingEvent);
              return (
                <>
                  <div className="px-6 pt-6 pb-1 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-[#3e2723] font-display">
                      {isReadOnlyEvent
                        ? "Event details"
                        : editingEvent
                          ? "Edit Event"
                          : isTeacher
                            ? "New Class Event"
                            : "New Event"}
                    </h3>
                    <button
                      onClick={() => {
                        setShowAddEventModal(false);
                        setEditingEvent(null);
                      }}
                      className="p-2 -m-2 hover:bg-slate-100 rounded-full text-[#3e2723]/60 hover:text-[#3e2723] transition-colors"
                      aria-label="Close"
                    >
                      <X size={20} />
                    </button>
                  </div>
                  <div className="px-6 py-5 space-y-5">
                    {editingEvent?.studentId && studentNameById.get(editingEvent.studentId) && (
                      <p className="text-sm text-[#3e2723]/70">
                        <span className="font-semibold text-[#3e2723]">
                          {studentNameById.get(editingEvent.studentId)}
                        </span>
                      </p>
                    )}
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-[#3e2723] mb-1.5">
                          Title
                        </label>
                        <input
                          type="text"
                          autoFocus={!editingEvent}
                          readOnly={isReadOnlyEvent}
                          disabled={isReadOnlyEvent}
                          className="w-full px-4 py-3 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] placeholder:text-[#3e2723]/40 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 transition-shadow disabled:bg-slate-50 disabled:cursor-default"
                          placeholder={
                            isTeacher
                              ? "e.g. Quiz Review"
                              : newEventType === "SICK_DAY"
                                ? "e.g. Flu, cold"
                                : newEventType === "DOCTOR_APPOINTMENT"
                                  ? "e.g. Annual check-up, dentist"
                                  : "e.g. Soccer practice, piano"
                          }
                          value={newEventTitle}
                          onChange={(e) => setNewEventTitle(e.target.value)}
                        />
                      </div>
                      {isParent && (
                        <div>
                          <label className="block text-sm font-semibold text-[#3e2723] mb-1.5">
                            Type
                          </label>
                          <select
                            value={newEventType}
                            onChange={(e) => setNewEventType(e.target.value as PlannerEventType)}
                            disabled={isReadOnlyEvent}
                            className="w-full px-4 py-3 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 transition-shadow disabled:bg-slate-50 disabled:cursor-default"
                          >
                            {PARENT_EVENT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {formatEventTypeLabel(t)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      {isTeacher && !editingEvent && (
                        <div>
                          <label className="block text-sm font-semibold text-[#3e2723] mb-1.5">
                            Class
                          </label>
                          <select
                            value={newEventClassId}
                            onChange={(e) => setNewEventClassId(e.target.value)}
                            disabled={isReadOnlyEvent}
                            className="w-full px-4 py-3 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 transition-shadow disabled:bg-slate-50 disabled:cursor-default"
                          >
                            <option value="">Select class</option>
                            {teacherClasses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="pt-1 border-t border-[#3e2723]/10">
                      <p className="text-sm font-semibold text-[#3e2723] mb-3">When</p>
                      <div className="flex gap-6 mb-4">
                        <label
                          className={`flex items-center gap-2.5 ${isReadOnlyEvent ? "" : "cursor-pointer group"}`}
                        >
                          <input
                            type="radio"
                            name="eventSchedule"
                            checked={isRecurringEvent}
                            onChange={() => setIsRecurringEvent(true)}
                            disabled={isReadOnlyEvent}
                            className="w-4 h-4 text-[#001d3d] border-[#3e2723]/30 focus:ring-[#001d3d]/40"
                          />
                          <span className="text-sm text-[#3e2723] group-hover:text-[#001d3d]">
                            Recurring (every week)
                          </span>
                        </label>
                        <label
                          className={`flex items-center gap-2.5 ${isReadOnlyEvent ? "" : "cursor-pointer group"}`}
                        >
                          <input
                            type="radio"
                            name="eventSchedule"
                            checked={!isRecurringEvent}
                            onChange={() => setIsRecurringEvent(false)}
                            disabled={isReadOnlyEvent}
                            className="w-4 h-4 text-[#001d3d] border-[#3e2723]/30 focus:ring-[#001d3d]/40"
                          />
                          <span className="text-sm text-[#3e2723] group-hover:text-[#001d3d]">
                            One-time
                          </span>
                        </label>
                      </div>
                      <label
                        className={`flex items-center gap-2.5 mb-4 p-3 rounded-xl bg-slate-50/80 w-fit ${isReadOnlyEvent ? "" : "cursor-pointer hover:bg-slate-100/80 transition-colors"}`}
                      >
                        <input
                          type="checkbox"
                          checked={newEventAllDay}
                          onChange={(e) => setNewEventAllDay(e.target.checked)}
                          disabled={isReadOnlyEvent}
                          className="w-4 h-4 rounded border-[#3e2723]/30 text-[#001d3d] focus:ring-[#001d3d]/40"
                        />
                        <span className="text-sm font-medium text-[#3e2723]">All day</span>
                      </label>
                      {isRecurringEvent ? (
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                              Day
                            </label>
                            <select
                              value={newEventDay}
                              onChange={(e) => setNewEventDay(e.target.value)}
                              disabled={isReadOnlyEvent}
                              className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                            >
                              {DAYS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          {!newEventAllDay && (
                            <>
                              <div>
                                <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                                  Start time
                                </label>
                                <select
                                  value={newEventHour}
                                  onChange={(e) => {
                                    const newStart = Number(e.target.value);
                                    setNewEventHour(newStart);
                                    setNewEventEndHour((prev) =>
                                      prev == null || prev <= newStart
                                        ? defaultEndHour(newStart)
                                        : prev
                                    );
                                  }}
                                  disabled={isReadOnlyEvent}
                                  className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                                >
                                  {HOURS.map((h) => (
                                    <option key={h} value={h}>
                                      {h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                                  End time (optional)
                                </label>
                                <select
                                  value={newEventEndHour ?? ""}
                                  onChange={(e) =>
                                    setNewEventEndHour(
                                      e.target.value === "" ? null : Number(e.target.value)
                                    )
                                  }
                                  disabled={isReadOnlyEvent}
                                  className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                                >
                                  <option value="">Same as start</option>
                                  {HOURS.filter((h) => h >= newEventHour).map((h) => (
                                    <option key={h} value={h}>
                                      {h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                              Date
                            </label>
                            <input
                              type="date"
                              value={newEventDate}
                              onChange={(e) => setNewEventDate(e.target.value)}
                              readOnly={isReadOnlyEvent}
                              disabled={isReadOnlyEvent}
                              className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                            />
                          </div>
                          {!newEventAllDay && (
                            <>
                              <div>
                                <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                                  Start time
                                </label>
                                <select
                                  value={newEventHour}
                                  onChange={(e) => {
                                    const newStart = Number(e.target.value);
                                    setNewEventHour(newStart);
                                    setNewEventEndHour((prev) =>
                                      prev == null || prev <= newStart
                                        ? defaultEndHour(newStart)
                                        : prev
                                    );
                                  }}
                                  disabled={isReadOnlyEvent}
                                  className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                                >
                                  {HOURS.map((h) => (
                                    <option key={h} value={h}>
                                      {h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <label className="block text-xs font-semibold text-[#3e2723]/70 mb-1.5">
                                  End time (optional)
                                </label>
                                <select
                                  value={newEventEndHour ?? ""}
                                  onChange={(e) =>
                                    setNewEventEndHour(
                                      e.target.value === "" ? null : Number(e.target.value)
                                    )
                                  }
                                  disabled={isReadOnlyEvent}
                                  className="w-full px-4 py-2.5 border border-[#3e2723]/15 rounded-xl bg-white text-[#3e2723] text-sm focus:outline-none focus:ring-2 focus:ring-[#001d3d]/30 focus:border-[#001d3d]/50 disabled:bg-slate-50 disabled:cursor-default"
                                >
                                  <option value="">Same as start</option>
                                  {HOURS.filter((h) => h >= newEventHour).map((h) => (
                                    <option key={h} value={h}>
                                      {h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="px-6 pb-6 pt-1 flex flex-col gap-2">
                    {!isReadOnlyEvent && (
                      <button
                        onClick={handleSaveEvent}
                        disabled={
                          !newEventTitle.trim() ||
                          (!editingEvent && isTeacher && !newEventClassId) ||
                          (!editingEvent && isParent && !selectedChildId)
                        }
                        className="w-full py-3.5 bg-[#001d3d] text-white rounded-xl font-semibold font-display hover:bg-[#002855] focus:outline-none focus:ring-2 focus:ring-[#001d3d] focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {editingEvent ? "Update event" : "Add event"}
                      </button>
                    )}
                    {editingEvent && canEditEvent(editingEvent) && (
                      <button
                        type="button"
                        onClick={handleDeletePlannerEvent}
                        className="w-full py-3 border border-red-200 text-red-600 rounded-xl font-semibold font-display hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-200 focus:ring-offset-2 transition-colors"
                      >
                        Delete event
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Deadline detail card */}
      {selectedDeadline && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 pt-6 pb-1 flex justify-between items-center">
              <h3 className="text-xl font-bold text-[#3e2723] font-display">Mission deadline</h3>
              <button
                onClick={() => setSelectedDeadline(null)}
                className="p-2 -m-2 hover:bg-slate-100 rounded-full text-[#3e2723]/60 hover:text-[#3e2723] transition-colors"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <p className="text-base font-semibold text-[#3e2723]">{selectedDeadline.title}</p>
              <p className="text-sm text-[#3e2723]/70">
                Due{" "}
                {new Date(selectedDeadline.dueDate).toLocaleDateString(undefined, {
                  weekday: "short",
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </p>
              {selectedDeadline.className && (
                <p className="text-sm text-[#3e2723]/70">Class: {selectedDeadline.className}</p>
              )}
            </div>
            <div className="px-6 pb-6 pt-1 flex gap-3">
              {isTeacher &&
                (() => {
                  const mission = missions.find((m) => m.id === selectedDeadline.id);
                  return mission?.classId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDeadline(null);
                        navigate(`/teacher/class/${mission.classId}`);
                      }}
                      className="flex-1 py-3 bg-[#001d3d] text-white rounded-xl font-semibold font-display hover:bg-[#001d3d]/90 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40 focus:ring-offset-2 transition-colors"
                    >
                      View class
                    </button>
                  ) : null;
                })()}
              {isStudent && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeadline(null);
                    navigate(`/student/mission/${selectedDeadline.id}`);
                  }}
                  className="flex-1 py-3 bg-[#001d3d] text-white rounded-xl font-semibold font-display hover:bg-[#001d3d]/90 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40 focus:ring-offset-2 transition-colors"
                >
                  View mission
                </button>
              )}
              {isParent && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeadline(null);
                    navigate(`/student/mission/${selectedDeadline.id}`);
                  }}
                  className="flex-1 py-3 bg-[#001d3d] text-white rounded-xl font-semibold font-display hover:bg-[#001d3d]/90 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40 focus:ring-offset-2 transition-colors"
                >
                  View mission
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-2xl font-bold text-[#3e2723] font-display">New Study Task</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 hover:bg-slate-100 rounded-full"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#3e2723] mb-1">Task Title</label>
                <input
                  autoFocus
                  type="text"
                  className="w-full p-3 border rounded-xl"
                  placeholder="e.g. Math Homework"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-[#3e2723] mb-1">Day</label>
                  <select
                    value={newTaskDay}
                    onChange={(e) => setNewTaskDay(e.target.value)}
                    className="w-full p-3 border rounded-xl bg-white"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#3e2723] mb-1">Time</label>
                  <select
                    value={newTaskHour}
                    onChange={(e) => setNewTaskHour(Number(e.target.value))}
                    className="w-full p-3 border rounded-xl bg-white"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>
                        {h > 12 ? `${h - 12} PM` : `${h} ${h === 12 ? "PM" : "AM"}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-bold text-[#3e2723]">Subject</label>
                  <button
                    onClick={() => {
                      setShowAddModal(false);
                      openSubjectModal();
                    }}
                    className="text-xs text-[#001d3d] font-bold hover:underline"
                  >
                    + Add Subject
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {subjects.map((sub) => (
                    <button
                      key={sub.name}
                      onClick={() => setSelectedSubject(sub)}
                      className={`px-3 py-1.5 rounded-full border-2 flex items-center gap-2 transition-all ${selectedSubject?.name === sub.name ? "border-[#3e2723] bg-slate-100" : "border-transparent bg-slate-50"}`}
                    >
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: sub.color }}
                      ></div>
                      <span className="text-xs font-bold text-[#3e2723]">{sub.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleAddTask}
              className="w-full py-4 bg-[#001d3d] text-white rounded-xl font-bold font-display hover:bg-[#002855]"
            >
              Add to Schedule
            </button>
          </div>
        </div>
      )}

      {/* Add/Edit Subject Modal */}
      {showSubjectModal && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 w-full max-w-sm shadow-2xl space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold text-[#3e2723] font-display">
                {editingSubjectOldName ? "Edit Subject" : "Add New Subject"}
              </h3>
              <button
                onClick={() => setShowSubjectModal(false)}
                className="p-2 hover:bg-slate-100 rounded-full"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#3e2723] mb-1">Subject Name</label>
                <input
                  type="text"
                  autoFocus
                  className="w-full p-3 border rounded-xl"
                  placeholder="e.g. Geometry"
                  value={subjectFormName}
                  onChange={(e) => setSubjectFormName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#3e2723] mb-2">Color Tag</label>
                <div className="flex items-center gap-4">
                  <input
                    type="color"
                    value={subjectFormColor}
                    onChange={(e) => setSubjectFormColor(e.target.value)}
                    className="w-12 h-12 p-1 rounded-lg cursor-pointer bg-white border"
                  />
                  <div className="text-sm text-gray-500">Pick a color for the calendar</div>
                </div>
              </div>
            </div>

            <button
              onClick={handleSaveSubject}
              className="w-full py-3 bg-[#001d3d] text-white rounded-xl font-bold font-display hover:bg-[#002855]"
            >
              {editingSubjectOldName ? "Update Subject" : "Create Subject"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudyPlan;
