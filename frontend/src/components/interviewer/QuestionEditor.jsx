import React, { useState } from 'react';
import { useForm, useFieldArray, useWatch, Controller } from 'react-hook-form';
import RichTextEditor from '../RichTextEditor';
import { CheckCircle2, Trash2, Code2 } from 'lucide-react'; 
import api from '../../api/axios';

export default function QuestionEditor({ initialData = null, onSuccess, onCancel }) {
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { register, control, handleSubmit, formState: { errors } } = useForm({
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
            await api[method](url, data);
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
        <form onSubmit={handleSubmit(onSubmit)} className="bg-white p-8 rounded-lg shadow-md border border-gray-200 relative">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-xl font-semibold text-gray-800">
                        {initialData ? 'Edit Question' : 'Create New Question'}
                    </h2>
                    <p className="text-sm text-gray-500">Configure your question settings and content.</p>
                </div>
                <button
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                    className="text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1 border border-blue-200 px-3 py-1 rounded-md hover:bg-blue-50 transition-colors"
                >
                    👁️ Preview View
                </button>
            </div>

            <div className="space-y-6">
                {/* Meta Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    {/* Dynamic Title Span: fills space if Language is hidden */}
                    <div className={questionType === 'CODING' ? "md:col-span-5" : "md:col-span-8"}>
                        <label className="block text-xs font-bold text-gray-500 uppercase">Question Title</label>
                        <input
                            {...register("title", { required: "Title is required" })}
                            className={`mt-1 block w-full border rounded-md shadow-sm sm:text-sm p-2 ${errors.title ? 'border-red-500' : 'border-gray-300'}`}
                            placeholder="e.g. Optimized Two Sum"
                        />
                    </div>
                    
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-gray-500 uppercase">Type</label>
                        <select {...register("type")} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm sm:text-sm p-2 bg-white">
                            <option value="CODING">Coding</option>
                            <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                            <option value="IDENTIFICATION">Identification</option>
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-gray-500 uppercase">Difficulty</label>
                        <select {...register("difficulty")} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm sm:text-sm p-2 bg-white">
                            <option value="easy">🟢 Easy</option>
                            <option value="medium">🟡 Medium</option>
                            <option value="hard">🔴 Hard</option>
                        </select>
                    </div>

                    {/* Conditional Language Selector */}
                    {questionType === 'CODING' && (
                        <div className="md:col-span-3 animate-in fade-in zoom-in-95 duration-200">
                            <label className="block text-xs font-bold text-gray-500 uppercase">
                                Language
                            </label>
                            <select 
                                {...register("language")} 
                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm sm:text-sm p-2 bg-white"
                            >
                                <option value="javascript">JavaScript</option>
                                <option value="python">Python 3</option>
                                <option value="java">Java 17</option>
                            </select>
                        </div>
                    )}
                </div>

                {/* Instructions */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Instructions</label>
                    <Controller
                        name="content"
                        control={control}
                        rules={{ required: "Instructions are required" }}
                        render={({ field }) => (
                            <RichTextEditor value={field.value} onChange={field.onChange} />
                        )}
                    />
                </div>

                {/* CODING SECTION */}
                {questionType === 'CODING' && (
                    <div className="space-y-4 animate-in fade-in duration-300 border-t pt-4">
                         <div className="flex items-center gap-2 text-blue-700">
                            <Code2 size={18} />
                            <h3 className="font-semibold italic">Starter Code ({formValues.language})</h3>
                        </div>
                        <textarea
                            {...register("starter_code")}
                            className="w-full h-40 p-3 font-mono text-sm bg-gray-900 text-gray-100 rounded-md border border-gray-700 focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder={`// Your ${formValues.language} starter code here...`}
                        />
                        
                        <div className="border-t pt-4">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-md font-medium text-gray-900">Test Cases</h3>
                                <button type="button" onClick={() => appendTest({ name: '', test_command: '', expected_output: '', is_hidden: false })} className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded border border-blue-200">
                                    + Add Case
                                </button>
                            </div>
                            {testFields.map((item, index) => (
                                <div key={item.id} className="grid grid-cols-12 gap-3 mb-3 items-end bg-gray-50 p-3 rounded-lg border border-gray-100 shadow-sm">
                                    <div className="col-span-3">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Label</label>
                                        <input {...register(`test_cases.${index}.name`)} className="w-full text-sm p-1 border rounded bg-white" />
                                    </div>
                                    <div className="col-span-4">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Command</label>
                                        <input {...register(`test_cases.${index}.test_command`)} className="w-full text-sm p-1 border rounded font-mono bg-white" />
                                    </div>
                                    <div className="col-span-3">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Expected</label>
                                        <input {...register(`test_cases.${index}.expected_output`)} className="w-full text-sm p-1 border rounded font-mono bg-white" />
                                    </div>
                                    <div className="col-span-2 flex justify-around items-center pt-5">
                                        <input type="checkbox" {...register(`test_cases.${index}.is_hidden`)} />
                                        <button type="button" onClick={() => removeTest(index)} className="text-red-400 hover:text-red-600">✕</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* MULTIPLE CHOICE SECTION */}
                {questionType === 'MULTIPLE_CHOICE' && (
                    <div className="space-y-4 border-t pt-4 animate-in slide-in-from-top-2">
                        <div className="flex justify-between items-center">
                            <h3 className="font-semibold text-green-700 flex items-center gap-2">
                                <CheckCircle2 size={18} /> Options
                            </h3>
                            <button type="button" onClick={() => appendOption({ text: '', is_correct: false })} className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded border border-blue-200">
                                + Add Choice
                            </button>
                        </div>
                        <div className="grid gap-3">
                            {optionFields.map((item, index) => (
                                <div key={item.id} className={`flex gap-3 items-center p-3 rounded-md border transition-colors ${formValues.options?.[index]?.is_correct ? 'border-green-500 bg-green-50' : 'bg-gray-50 border-gray-200'}`}>
                                    <input type="checkbox" {...register(`options.${index}.is_correct`)} className="h-5 w-5 text-green-600 cursor-pointer" />
                                    <input {...register(`options.${index}.text`, { required: true })} placeholder="Choice text..." className="flex-1 text-sm p-2 border rounded bg-white" />
                                    <button type="button" onClick={() => removeOption(index)} className="text-gray-400 hover:text-red-600"><Trash2 size={16}/></button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* IDENTIFICATION SECTION */}
                {questionType === 'IDENTIFICATION' && (
                    <div className="space-y-2 border-t pt-4 animate-in slide-in-from-top-2">
                        <h3 className="text-md font-medium text-gray-900">Exact Match Answer</h3>
                        <input
                            {...register("correct_answer", { required: true })}
                            className="w-full text-sm p-2 border rounded border-gray-300"
                        />
                    </div>
                )}
            </div>

            {/* Actions */}
            <div className="mt-10 pt-6 border-t flex justify-end gap-3">
                <button type="button" onClick={onCancel} className="px-6 py-2 rounded-md font-medium text-gray-600 hover:bg-gray-100 border border-gray-200">
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`bg-blue-600 text-white px-8 py-2 rounded-md font-semibold shadow-md hover:bg-blue-700 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                    {isSubmitting ? 'Saving...' : initialData ? 'Update Question' : 'Publish Question'}
                </button>
            </div>
        </form>
    );
}