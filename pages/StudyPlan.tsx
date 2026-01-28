import React, { useContext, useState, useEffect } from 'react';
import { AppContext } from '../App';
import { CalendarRange, Plus, ChevronLeft, ChevronRight, Clock, Trash2, X, Edit2, Check, Calendar, LayoutGrid, CalendarDays, Maximize } from 'lucide-react';
import { StudyTask, Subject } from '../types';

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8 AM to 8 PM
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Map standard JS Date getDay (0=Sun) to our App Day strings
const getDayString = (date: Date) => {
    const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return map[date.getDay()];
};

const StudyPlan: React.FC = () => {
  const { state, addStudyTask, deleteStudyTask, addSubject, editSubject } = useContext(AppContext);
  const { studyPlan, subjects } = state;
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  
  // View State
  const [viewMode, setViewMode] = useState<'DAY' | 'WEEK' | 'MONTH' | 'YEAR'>('WEEK');
  const [currentDate, setCurrentDate] = useState(new Date());

  // New Task State
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDay, setNewTaskDay] = useState('Mon');
  const [newTaskHour, setNewTaskHour] = useState(9);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  // Subject Edit State
  const [editingSubjectOldName, setEditingSubjectOldName] = useState<string | null>(null);
  const [subjectFormName, setSubjectFormName] = useState('');
  const [subjectFormColor, setSubjectFormColor] = useState('#ef4444');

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
        completed: false
    };
    addStudyTask(task);
    setShowAddModal(false);
    setNewTaskTitle('');
  };

  const openSubjectModal = (subject?: Subject) => {
      if (subject) {
          setEditingSubjectOldName(subject.name);
          setSubjectFormName(subject.name);
          setSubjectFormColor(subject.color);
      } else {
          setEditingSubjectOldName(null);
          setSubjectFormName('');
          setSubjectFormColor('#ef4444');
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

  // --- NAVIGATION ---
  const handleNav = (direction: 'PREV' | 'NEXT') => {
      const newDate = new Date(currentDate);
      const sign = direction === 'NEXT' ? 1 : -1;
      
      if (viewMode === 'DAY') newDate.setDate(newDate.getDate() + sign);
      if (viewMode === 'WEEK') newDate.setDate(newDate.getDate() + (sign * 7));
      if (viewMode === 'MONTH') newDate.setMonth(newDate.getMonth() + sign);
      if (viewMode === 'YEAR') newDate.setFullYear(newDate.getFullYear() + sign);
      
      setCurrentDate(newDate);
  };

  const getHeaderText = () => {
      const options: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
      if (viewMode === 'DAY') return currentDate.toLocaleDateString('en-US', { ...options, day: 'numeric', weekday: 'short' });
      if (viewMode === 'WEEK') return `Week of ${currentDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      if (viewMode === 'MONTH') return currentDate.toLocaleDateString('en-US', options);
      if (viewMode === 'YEAR') return currentDate.getFullYear().toString();
      return '';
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
    const taskToMove = studyPlan.find(t => t.id === taskId);
    if (taskToMove) {
        deleteStudyTask(taskId);
        addStudyTask({ ...taskToMove, day, hour });
    }
  };

  return (
    <div className="flex h-[calc(100vh-120px)] gap-6 relative">
        
      {/* Sidebar - Plan Overview / Legend */}
      <div className="hidden md:flex flex-col w-64 bg-white border border-[#3e2723]/10 rounded-2xl overflow-hidden flex-shrink-0 h-full">
         <div className="p-4 bg-[#f0f2f5] border-b border-[#3e2723]/10 flex justify-between items-center">
             <h3 className="font-bold text-[#3e2723] font-display flex items-center gap-2">
                 <CalendarRange size={16} /> Subjects
             </h3>
         </div>
         <div className="flex-1 overflow-y-auto p-4 space-y-3">
             {subjects.map(sub => (
                 <div key={sub.name} className="flex items-center justify-between group">
                     <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: sub.color }}></div>
                        <span className="font-bold text-[#3e2723] text-sm truncate max-w-[120px]" title={sub.name}>{sub.name}</span>
                     </div>
                     <button 
                       onClick={() => openSubjectModal(sub)}
                       className="p-1 text-[#3e2723]/40 hover:text-[#001d3d] hover:bg-slate-100 rounded opacity-0 group-hover:opacity-100 transition-all"
                       title="Edit Subject"
                     >
                        <Edit2 size={12} />
                     </button>
                 </div>
             ))}
         </div>
         <div className="p-4 border-t border-[#3e2723]/10 space-y-2">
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
         </div>
      </div>

      {/* Main Calendar Area */}
      <div className="flex-1 flex flex-col bg-white rounded-3xl border border-[#3e2723]/10 overflow-hidden shadow-sm min-w-0">
        
        {/* Calendar Header with View Switcher */}
        <div className="px-6 py-4 border-b border-[#3e2723]/10 flex flex-col md:flex-row justify-between items-center bg-white sticky top-0 z-20 gap-4">
            <div className="flex items-center gap-4">
                <div className="flex items-center bg-[#f0f2f5] rounded-xl p-1">
                    <button onClick={() => setViewMode('DAY')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'DAY' ? 'bg-white shadow-sm text-[#001d3d]' : 'text-[#3e2723]/60'}`}>Day</button>
                    <button onClick={() => setViewMode('WEEK')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'WEEK' ? 'bg-white shadow-sm text-[#001d3d]' : 'text-[#3e2723]/60'}`}>Week</button>
                    <button onClick={() => setViewMode('MONTH')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'MONTH' ? 'bg-white shadow-sm text-[#001d3d]' : 'text-[#3e2723]/60'}`}>Month</button>
                    <button onClick={() => setViewMode('YEAR')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'YEAR' ? 'bg-white shadow-sm text-[#001d3d]' : 'text-[#3e2723]/60'}`}>Year</button>
                </div>
                
                <div className="flex items-center gap-2">
                    <button onClick={() => handleNav('PREV')} className="p-2 hover:bg-slate-100 rounded-full"><ChevronLeft size={20} /></button>
                    <h2 className="text-lg font-bold text-[#3e2723] font-display w-32 text-center">{getHeaderText()}</h2>
                    <button onClick={() => handleNav('NEXT')} className="p-2 hover:bg-slate-100 rounded-full"><ChevronRight size={20} /></button>
                </div>
            </div>
            
            {/* Mobile Add Button */}
            <button onClick={() => setShowAddModal(true)} className="md:hidden p-2 bg-[#001d3d] text-white rounded-lg">
                <Plus size={20} />
            </button>
        </div>

        {/* --- VIEW CONTENT --- */}
        <div className="flex-1 overflow-y-auto flex flex-col relative">

            {/* DAY VIEW */}
            {viewMode === 'DAY' && (
                <div className="p-4 max-w-2xl mx-auto w-full">
                    {HOURS.map(hour => {
                        const dayStr = getDayString(currentDate);
                        const task = studyPlan.find(t => t.day === dayStr && t.hour === hour);
                        return (
                            <div key={hour} className="flex gap-4 mb-4">
                                <div className="w-16 text-right font-bold text-[#3e2723]/40 text-sm pt-2">
                                    {hour > 12 ? `${hour - 12} PM` : `${hour} ${hour === 12 ? 'PM' : 'AM'}`}
                                </div>
                                <div className="flex-1 min-h-[80px] rounded-xl border-2 border-dashed border-[#3e2723]/5 p-2 relative">
                                    {task ? (
                                        <div className="absolute inset-0 bg-[#f0f2f5] rounded-lg m-1 border-l-4 p-3 shadow-sm flex flex-col justify-center" style={{ borderLeftColor: task.subject.color }}>
                                            <p className="font-bold text-[#3e2723]">{task.title}</p>
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#3e2723]/60 w-fit mt-1">{task.subject.name}</span>
                                        </div>
                                    ) : (
                                        <div onClick={() => { setNewTaskDay(dayStr); setNewTaskHour(hour); setShowAddModal(true); }} className="w-full h-full cursor-pointer hover:bg-slate-50 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                                            <Plus className="text-[#3e2723]/20" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* WEEK VIEW */}
            {viewMode === 'WEEK' && (
                <div className="flex-1 flex flex-col min-w-[800px]">
                    <div className="flex border-b border-[#3e2723]/5 sticky top-0 bg-white z-10">
                        <div className="w-16 flex-shrink-0 border-r border-[#3e2723]/5 bg-gray-50"></div>
                        {DAYS.map(day => (
                            <div key={day} className="flex-1 py-3 text-center border-r border-[#3e2723]/5 last:border-0 bg-gray-50">
                                <p className="text-xs font-bold text-[#3e2723]/40 uppercase mb-1">{day}</p>
                            </div>
                        ))}
                    </div>
                    <div className="flex-1">
                        {HOURS.map((hour) => (
                            <div key={hour} className="flex h-24 border-b border-[#3e2723]/5 last:border-0">
                                <div className="w-16 flex-shrink-0 border-r border-[#3e2723]/5 text-xs text-[#3e2723]/40 font-bold p-2 text-right">
                                    {hour > 12 ? `${hour - 12} PM` : `${hour} ${hour === 12 ? 'PM' : 'AM'}`}
                                </div>
                                {DAYS.map((day) => {
                                    const task = studyPlan.find(t => t.day === day && t.hour === hour);
                                    return (
                                        <div 
                                          key={`${day}-${hour}`}
                                          data-day={day}
                                          data-hour={hour}
                                          className="flex-1 border-r border-[#3e2723]/5 last:border-0 p-1 relative group hover:bg-slate-50 transition-colors cursor-pointer"
                                          onDragOver={handleDragOver}
                                          onDrop={(e) => handleDrop(e, day, hour)}
                                          onClick={() => { if(!task) { setNewTaskDay(day); setNewTaskHour(hour); setShowAddModal(true); }}}
                                        >
                                            {!task && <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none"><Plus size={20} className="text-[#001d3d]/20" /></div>}
                                            {task && (
                                                <div 
                                                  draggable
                                                  onDragStart={(e) => handleDragStart(e, task.id)}
                                                  className="w-full h-full rounded-md p-2 shadow-sm overflow-hidden relative group/task cursor-grab active:cursor-grabbing"
                                                  style={{ backgroundColor: `${task.subject.color}20`, borderLeft: `4px solid ${task.subject.color}` }}
                                                >
                                                    <p className="text-xs font-bold truncate" style={{ color: task.subject.color }}>{task.title}</p>
                                                    <p className="text-[10px] opacity-60 font-medium truncate">{task.subject.name}</p>
                                                    <button onClick={(e) => { e.stopPropagation(); deleteStudyTask(task.id); }} className="absolute top-1 right-1 p-1 bg-white rounded-full shadow-sm opacity-0 group-hover/task:opacity-100 hover:text-red-500"><Trash2 size={12} /></button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* MONTH VIEW */}
            {viewMode === 'MONTH' && (
                <div className="p-4 h-full">
                    <div className="grid grid-cols-7 gap-1 h-full">
                        {DAYS.map(d => <div key={d} className="text-center text-xs font-bold text-[#3e2723]/40 uppercase py-2 bg-gray-50 rounded-t-lg">{d}</div>)}
                        {(() => {
                            const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
                            const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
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
                                const currentDayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), d);
                                const dayStr = getDayString(currentDayDate);
                                // Get recurring tasks for this weekday
                                const dailyTasks = studyPlan.filter(t => t.day === dayStr);

                                grid.push(
                                    <div key={d} className="bg-white border border-[#3e2723]/10 rounded-lg p-2 min-h-[80px] overflow-hidden flex flex-col gap-1 relative hover:border-[#001d3d] transition-colors">
                                        <span className={`text-sm font-bold ${d === new Date().getDate() && currentDate.getMonth() === new Date().getMonth() ? 'bg-[#001d3d] text-white w-6 h-6 flex items-center justify-center rounded-full' : 'text-[#3e2723]'}`}>{d}</span>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {dailyTasks.map(t => (
                                                <div key={t.id} className="w-2 h-2 rounded-full" style={{ backgroundColor: t.subject.color }} title={`${t.title} (${t.hour}:00)`}></div>
                                            ))}
                                            {dailyTasks.length > 0 && <span className="text-[10px] text-gray-400">+{dailyTasks.length}</span>}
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
            {viewMode === 'YEAR' && (
                <div className="p-8 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {Array.from({ length: 12 }, (_, i) => {
                         const monthDate = new Date(currentDate.getFullYear(), i, 1);
                         const monthName = monthDate.toLocaleDateString('en-US', { month: 'long' });
                         
                         // Calculate busy-ness (total tasks occurring in this month)
                         // Since schedule is weekly recurring, every month is roughly equally busy, 
                         // but we can visualize the pattern of weekdays.
                         
                         return (
                             <div key={i} className="bg-white border border-[#3e2723]/10 rounded-xl p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => { setCurrentDate(monthDate); setViewMode('MONTH'); }}>
                                 <h4 className="font-bold text-[#001d3d] mb-2">{monthName}</h4>
                                 <div className="grid grid-cols-7 gap-0.5">
                                     {Array.from({ length: 35 }, (_, d) => (
                                         <div key={d} className={`w-full h-1.5 rounded-sm ${d % 7 > 4 ? 'bg-gray-100' : 'bg-[#001d3d]/10'}`}></div> // Dummy visual for year view
                                     ))}
                                 </div>
                             </div>
                         )
                    })}
                </div>
            )}

        </div>
      </div>

      {/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
                <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-bold text-[#3e2723] font-display">New Study Task</h3>
                    <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-slate-100 rounded-full"><X size={24}/></button>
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
                          onChange={e => setNewTaskTitle(e.target.value)}
                        />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-[#3e2723] mb-1">Day</label>
                            <select value={newTaskDay} onChange={e => setNewTaskDay(e.target.value)} className="w-full p-3 border rounded-xl bg-white">
                                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-[#3e2723] mb-1">Time</label>
                            <select value={newTaskHour} onChange={e => setNewTaskHour(Number(e.target.value))} className="w-full p-3 border rounded-xl bg-white">
                                {HOURS.map(h => <option key={h} value={h}>{h > 12 ? `${h-12} PM` : `${h} ${h===12?'PM':'AM'}`}</option>)}
                            </select>
                        </div>
                    </div>

                    <div>
                        <div className="flex justify-between items-center mb-2">
                             <label className="block text-sm font-bold text-[#3e2723]">Subject</label>
                             <button onClick={() => { setShowAddModal(false); openSubjectModal(); }} className="text-xs text-[#001d3d] font-bold hover:underline">+ Add Subject</button>
                        </div>
                        
                        <div className="flex flex-wrap gap-2">
                            {subjects.map(sub => (
                                <button
                                  key={sub.name}
                                  onClick={() => setSelectedSubject(sub)}
                                  className={`px-3 py-1.5 rounded-full border-2 flex items-center gap-2 transition-all ${selectedSubject?.name === sub.name ? 'border-[#3e2723] bg-slate-100' : 'border-transparent bg-slate-50'}`}
                                >
                                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: sub.color }}></div>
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
                        {editingSubjectOldName ? 'Edit Subject' : 'Add New Subject'}
                    </h3>
                    <button onClick={() => setShowSubjectModal(false)} className="p-2 hover:bg-slate-100 rounded-full"><X size={20}/></button>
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
                          onChange={e => setSubjectFormName(e.target.value)}
                        />
                     </div>
                     <div>
                        <label className="block text-sm font-bold text-[#3e2723] mb-2">Color Tag</label>
                        <div className="flex items-center gap-4">
                           <input 
                             type="color" 
                             value={subjectFormColor}
                             onChange={e => setSubjectFormColor(e.target.value)}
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
                     {editingSubjectOldName ? 'Update Subject' : 'Create Subject'}
                 </button>
             </div>
          </div>
      )}

    </div>
  );
};

export default StudyPlan;