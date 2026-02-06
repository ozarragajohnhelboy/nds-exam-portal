import React, { useState } from 'react';
import { useForm, useFieldArray, useWatch, Controller } from 'react-hook-form';
import RichTextEditor from '../common/RichTextEditor';
import { CheckCircle2, Trash2, Code2 } from 'lucide-react';
import QuestionPreview from './QuestionPreview';
import api from '../../api/axios';

export default function QuestionEditor({ initialData = null, onSuccess, onCancel }) {
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { register, control, handleSubmit, formState: { errors }, setValue } = useForm({
        defaultValues: initialData || {
            title: '',
            content: '',
            type: 'CODING',
            difficulty: 'easy',
            language: 'javascript',
            starter_code: '',
            correct_answer: '',
            options: [{ text: '', is_correct: false }],
            test_cases: [{ name: 'Default', test_command: '', expected_output: '', is_hidden: false }]
        }
    });

    // Integrated Upload Handler for RichTextEditor
    const handleEditorImageUpload = async (file) => {
        const formData = new FormData();
        formData.append('image', file);
        try {
            const response = await api.post('/upload/images', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            return response.data.url;
        } catch (err) {
            console.error("Editor Image Upload Failed:", err);
            throw new Error("Upload failed");
        }
    };

    // Watching form values for conditional rendering and dynamic labels
    const formValues = useWatch({ control });
    const questionType = formValues.type;

    const { fields: testFields, append: appendTest, remove: removeTest } = useFieldArray({ control, name: "test_cases" });
    const { fields: optionFields, append: appendOption, remove: removeOption } = useFieldArray({ control, name: "options" });

    const onSubmit = async (data) => {
        setIsSubmitting(true);
        try {
            const isEdit = !!initialData?.id;
            const url = isEdit ? `/interviewer/questions/${initialData.id}` : '/interviewer/questions';
            const method = isEdit ? 'put' : 'post';

            // Payload filtering: only send data relevant to the selected question type
            const payload = {
                ...data,
                options: data.type === 'MULTIPLE_CHOICE' ? data.options : [],
                test_cases: data.type === 'CODING' ? data.test_cases : [],
                correct_answer: data.type === 'IDENTIFICATION' ? data.correct_answer : null,
                // Ensure language is only relevant for CODING
                language: data.type === 'CODING' ? data.language : null
            };

            await api[method](url, payload);
            alert(`Question ${isEdit ? 'updated' : 'created'} successfully!`);
            if (onSuccess) onSuccess();
        } catch (err) {
            console.error(err);
            alert("Save failed: " + (err.response?.data?.error || err.message));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <form onSubmit={handleSubmit(onSubmit)} className="bg-white p-8 rounded-lg shadow-md border border-gray-200 relative animate-in fade-in duration-500">
                {/* Header */}
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h2 className="text-xl font-semibold text-nds-navy">
                            {initialData ? 'Edit Question' : 'Create New Question'}
                        </h2>
                        <p className="text-sm text-slate-500 font-medium">Configure your question settings and content.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsPreviewOpen(true)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 border border-blue-200 px-3 py-1.5 rounded-md hover:bg-blue-50 transition-all uppercase tracking-wider"
                    >
                        👁️ Preview View
                    </button>
                </div>

                <div className="space-y-6">
                    {/* Meta Row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        <div className={questionType === 'CODING' ? "md:col-span-5" : "md:col-span-8"}>
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Question Title</label>
                            <input
                                {...register("title", { required: "Title is required" })}
                                className={`input-field ${errors.title ? 'border-red-500' : ''}`}
                                placeholder="e.g. Optimized Two Sum"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Type</label>
                            <select {...register("type")} className="input-field bg-white cursor-pointer">
                                <option value="CODING">Coding</option>
                                <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                                <option value="IDENTIFICATION">Identification</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Difficulty</label>
                            <select {...register("difficulty")} className="input-field bg-white cursor-pointer">
                                <option value="easy">🟢 Easy</option>
                                <option value="medium">🟡 Medium</option>
                                <option value="hard">🔴 Hard</option>
                            </select>
                        </div>

                        {questionType === 'CODING' && (
                            <div className="md:col-span-3 animate-in slide-in-from-top-2 duration-200">
                                <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Language</label>
                                <select {...register("language")} className="input-field bg-white cursor-pointer">
                                    <option value="javascript">JavaScript</option>
                                    <option value="python">Python 3</option>
                                    <option value="java">Java 17</option>
                                </select>
                            </div>
                        )}
                    </div>

                    {/* Instructions with Integrated RichTextEditor */}
                    <div className="prose-container">
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Instructions</label>
                        <Controller
                            name="content"
                            control={control}
                            rules={{ required: "Instructions are required" }}
                            render={({ field }) => (
                                <RichTextEditor
                                    value={field.value}
                                    onChange={field.onChange}
                                    onImageUpload={handleEditorImageUpload}
                                />
                            )}
                        />
                        {errors.content && <p className="text-red-500 text-[10px] font-bold mt-1 uppercase tracking-tight">{errors.content.message}</p>}
                    </div>

                    {/* CODING SECTION */}
                    {questionType === 'CODING' && (
                        <div className="space-y-4 animate-in fade-in duration-300 border-t border-slate-100 pt-6">
                            <div className="flex items-center gap-2 text-nds-steel">
                                <Code2 size={16} />
                                <h3 className="text-xs font-black uppercase tracking-widest">Starter Code ({formValues.language})</h3>
                            </div>
                            <textarea
                                {...register("starter_code")}
                                className="w-full h-48 p-4 font-mono text-sm bg-slate-900 text-slate-100 rounded-lg border border-slate-800 focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                                placeholder={`// Write initial code for ${formValues.language}...`}
                            />

                            <div className="border-t border-slate-100 pt-6">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-xs font-black text-nds-navy uppercase tracking-widest">Test Cases</h3>
                                    <button type="button" onClick={() => appendTest({ name: '', test_command: '', expected_output: '', is_hidden: false })} className="btn-primary">
                                        + Add Case
                                    </button>
                                </div>
                                <div className="space-y-3">
                                    {testFields.map((item, index) => (
                                        <div key={item.id} className="grid grid-cols-12 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-100 shadow-sm transition-all hover:border-slate-300">
                                            <div className="col-span-3">
                                                <label className="text-[10px] uppercase font-black text-slate-400 mb-1 block">Label</label>
                                                <input {...register(`test_cases.${index}.name`)} placeholder="e.g. Basic case" className="input-field text-sm" />
                                            </div>
                                            <div className="col-span-4">
                                                <label className="text-[10px] uppercase font-black text-slate-400 mb-1 block">Command</label>
                                                <input {...register(`test_cases.${index}.test_command`)} placeholder="sum(1,2)" className="input-field text-sm font-mono" />
                                            </div>
                                            <div className="col-span-3">
                                                <label className="text-[10px] uppercase font-black text-slate-400 mb-1 block">Expected Output</label>
                                                <input {...register(`test_cases.${index}.expected_output`)} placeholder="3" className="input-field text-sm font-mono" />
                                            </div>
                                            <div className="col-span-2 flex justify-between items-center pt-5 pl-2">
                                                <div className="flex flex-col items-center">
                                                    <label className="text-[9px] uppercase font-black text-slate-400 mb-1">Hidden</label>
                                                    <input type="checkbox" {...register(`test_cases.${index}.is_hidden`)} className="h-4 w-4 rounded border-slate-300 text-nds-navy" />
                                                </div>
                                                <button type="button" onClick={() => removeTest(index)} className="text-slate-400 hover:text-red-500 transition-colors">
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* MULTIPLE CHOICE SECTION */}
                    {questionType === 'MULTIPLE_CHOICE' && (
                        <div className="space-y-4 border-t border-slate-100 pt-6 animate-in slide-in-from-top-2">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xs font-black text-nds-navy uppercase tracking-widest flex items-center gap-2">
                                    <CheckCircle2 size={16} className="text-green-600" /> Options
                                </h3>
                                <button type="button" onClick={() => appendOption({ text: '', is_correct: false })} className="btn-primary">
                                    + Add Choice
                                </button>
                            </div>
                            <div className="grid gap-3">
                                {optionFields.map((item, index) => (
                                    <div key={item.id} className={`flex gap-3 items-center p-3 rounded-lg border transition-all ${formValues.options?.[index]?.is_correct ? 'border-green-500 bg-green-50/50 shadow-sm' : 'bg-slate-50 border-slate-200'}`}>
                                        <input type="checkbox" {...register(`options.${index}.is_correct`)} className="h-5 w-5 rounded-full text-green-600 cursor-pointer border-slate-300" />
                                        <input {...register(`options.${index}.text`, { required: true })} placeholder="Type the choice description..." className="flex-1 text-sm p-2 bg-white border border-slate-200 rounded-md outline-none focus:ring-1 focus:ring-nds-steel" />
                                        <button type="button" onClick={() => removeOption(index)} className="text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={18} /></button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* IDENTIFICATION SECTION */}
                    {questionType === 'IDENTIFICATION' && (
                        <div className="space-y-2 border-t border-slate-100 pt-6 animate-in slide-in-from-top-2">
                            <h3 className="text-xs font-black text-nds-navy uppercase tracking-widest">Exact Match Answer</h3>
                            <input
                                {...register("correct_answer", { required: true })}
                                placeholder="Type the correct string answer..."
                                className="input-field"
                            />
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="mt-10 pt-6 border-t border-slate-100 flex justify-end gap-3">
                    <button type="button" onClick={onCancel} className="px-6 py-2 rounded-md font-bold text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all">
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`bg-nds-navy text-white px-10 py-2 rounded-md font-black text-[10px] uppercase tracking-[0.2em] shadow-lg shadow-nds-navy/20 hover:bg-nds-steel transition-all ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {isSubmitting ? 'Syncing...' : initialData ? 'Update Question' : 'Publish Question'}
                    </button>
                </div>
            </form>

            {/* Modal Toggle */}
            {isPreviewOpen && (
                <QuestionPreview
                    data={formValues}
                    onClose={() => setIsPreviewOpen(false)}
                />
            )}
        </>
    );
}