import React, { useState } from 'react';
import { useForm, useFieldArray, useWatch, Controller } from 'react-hook-form';
import RichTextEditor from '../RichTextEditor';
import api from '../../api/axios';

export default function QuestionEditor({ initialData = null, onSuccess, onCancel }) {
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { register, control, handleSubmit, setValue, formState: { errors } } = useForm({
        defaultValues: initialData || {
            title: '',
            content: '',
            type: 'CODING',
            difficulty: 'medium',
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
                    <p className="text-sm text-gray-500">Define your challenge and test cases below.</p>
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700">Question Title</label>
                        <input
                            {...register("title", { required: "Title is required" })}
                            className={`mt-1 block w-full border rounded-md shadow-sm sm:text-sm p-2 ${errors.title ? 'border-red-500' : 'border-gray-300'}`}
                            placeholder="e.g. Two Sum"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Type</label>
                        <select {...register("type")} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm sm:text-sm p-2 bg-white">
                            <option value="CODING">Coding</option>
                            <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                            <option value="IDENTIFICATION">Identification</option>
                        </select>
                    </div>
                </div>

                {/* Rich Text Editor */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Instructions (Markdown/Rich Text)</label>
                    <Controller
                        name="content"
                        control={control}
                        rules={{ required: "Instructions are required" }}
                        render={({ field }) => (
                            <RichTextEditor
                                value={field.value}
                                onChange={field.onChange}
                            />
                        )}
                    />
                    {errors.content && <p className="text-red-500 text-xs mt-1">{errors.content.message}</p>}
                </div>

                {/* Conditional Coding Section */}
                {questionType === 'CODING' && (
                    <div className="space-y-4 animate-in fade-in duration-300">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Starter Code</label>
                            <textarea
                                {...register("starter_code")}
                                className="w-full h-32 p-3 font-mono text-sm bg-gray-900 text-gray-100 rounded-md border border-gray-700 focus:ring-2 focus:ring-blue-500 outline-none"
                                placeholder="function solution() {\n  // Write your code here\n}"
                            />
                        </div>

                        <div className="border-t pt-4">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-md font-medium text-gray-900">Automated Test Cases</h3>
                                <button type="button" onClick={() => appendTest({ name: '', test_command: '', expected_output: '', is_hidden: false })} className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded hover:bg-blue-100 border border-blue-200">
                                    + Add Case
                                </button>
                            </div>
                            {testFields.map((item, index) => (
                                <div key={item.id} className="grid grid-cols-12 gap-3 mb-3 items-end bg-gray-50 p-3 rounded-lg border border-gray-100 shadow-sm">
                                    <div className="col-span-3">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Label</label>
                                        <input {...register(`test_cases.${index}.name`)} placeholder="Sample 1" className="w-full text-sm p-1 border rounded bg-white" />
                                    </div>
                                    <div className="col-span-4">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Input/Command</label>
                                        <input {...register(`test_cases.${index}.test_command`)} placeholder="node script.js 1 2" className="w-full text-sm p-1 border rounded font-mono bg-white" />
                                    </div>
                                    <div className="col-span-3">
                                        <label className="text-[10px] uppercase font-bold text-gray-400">Expected Output</label>
                                        <input {...register(`test_cases.${index}.expected_output`)} placeholder="3" className="w-full text-sm p-1 border rounded font-mono bg-white" />
                                    </div>
                                    <div className="col-span-2 flex justify-around items-center pt-5">
                                        <div className="flex flex-col items-center">
                                            <span className="text-[10px] text-gray-400">Hidden</span>
                                            <input type="checkbox" {...register(`test_cases.${index}.is_hidden`)} />
                                        </div>
                                        <button type="button" onClick={() => removeTest(index)} className="text-red-400 hover:text-red-600">✕</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Multiple Choice Section */}
                {questionType === 'MULTIPLE_CHOICE' && (
                    <div className="space-y-4 border-t pt-4 animate-in slide-in-from-top-2">
                        <div className="flex justify-between items-center">
                            <h3 className="text-md font-medium text-gray-900">Options</h3>
                            <button type="button" onClick={() => appendOption({ text: '', is_correct: false })} className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded border border-blue-200">
                                + Add Option
                            </button>
                        </div>
                        {optionFields.map((item, index) => (
                            <div key={item.id} className="flex gap-3 items-center bg-gray-50 p-3 rounded-md border border-gray-100">
                                <input
                                    type="radio"
                                    checked={item.is_correct}
                                    onChange={() => {
                                        optionFields.forEach((_, i) => setValue(`options.${i}.is_correct`, i === index));
                                    }}
                                    className="h-4 w-4 text-blue-600"
                                />
                                <input
                                    {...register(`options.${index}.text`, { required: true })}
                                    placeholder={`Choice ${index + 1}`}
                                    className="flex-1 text-sm p-2 border rounded"
                                />
                                <button type="button" onClick={() => removeOption(index)} className="text-gray-400 hover:text-red-600">✕</button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Identification Section */}
                {questionType === 'IDENTIFICATION' && (
                    <div className="space-y-2 border-t pt-4 animate-in slide-in-from-top-2">
                        <h3 className="text-md font-medium text-gray-900">Correct Answer</h3>
                        <input
                            {...register("correct_answer", { required: true })}
                            placeholder="Type the exact case-sensitive answer"
                            className="w-full text-sm p-2 border rounded border-gray-300"
                        />
                    </div>
                )}
            </div>

            {/* Form Actions */}
            <div className="mt-10 pt-6 border-t flex justify-end gap-3">
<button
                    type="button" // CRITICAL: Prevents validation/submission
                    onClick={(e) => {
                        e.preventDefault(); // Extra layer of protection
                        if (onCancel) onCancel();
                    }}
                    className="px-6 py-2 rounded-md font-medium text-gray-600 hover:bg-gray-100 transition-colors border border-gray-200"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`bg-blue-600 text-white px-8 py-2 rounded-md font-semibold shadow-md hover:bg-blue-700 transition-all ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                    {isSubmitting ? 'Saving...' : initialData ? 'Update Question' : 'Publish Question'}
                </button>
            </div>

            {/* PREVIEW MODAL */}
            {isPreviewOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-xl shadow-2xl flex flex-col">
                        <div className="bg-gray-50 border-b p-4 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-gray-800">Candidate Experience Preview</h3>
                                <p className="text-xs text-gray-500 italic">This is how the question appears during the test</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsPreviewOpen(false)}
                                className="text-gray-400 hover:text-gray-600 text-2xl"
                            >✕</button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-8">
                            <div className="mb-6">
                                <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded mb-2">
                                    {formValues.type}
                                </span>
                                <h1 className="text-3xl font-bold text-gray-900">{formValues.title || 'Untitled Question'}</h1>
                            </div>

                            {/* Live Instruction Content */}
                            <div
                                className="prose prose-slate max-w-none mt-6 border-t pt-6"
                                dangerouslySetInnerHTML={{ __html: formValues.content }}
                            />

                            {/* Interaction Preview */}
                            {questionType === 'MULTIPLE_CHOICE' && (
                                <div className="mt-8 space-y-3">
                                    <p className="text-sm font-semibold text-gray-700 mb-2">Select the best answer:</p>
                                    {formValues.options?.map((opt, i) => (
                                        <div key={i} className="flex items-center p-4 border border-gray-200 rounded-lg bg-white shadow-sm">
                                            <div className="w-4 h-4 rounded-full border border-gray-300 mr-3" />
                                            <span className="text-gray-800">{opt.text || `Option ${i + 1}`}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {questionType === 'IDENTIFICATION' && (
                                <div className="mt-8 border-t pt-6">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Your Answer:</label>
                                    <input disabled placeholder="Candidate types answer here..." className="w-full p-3 border border-gray-300 rounded-md bg-gray-50" />
                                </div>
                            )}
                        </div>

                        <div className="p-4 bg-blue-50 border-t flex justify-center">
                            <button
                                type="button"
                                onClick={() => setIsPreviewOpen(false)}
                                className="bg-blue-600 text-white px-8 py-2 rounded-lg font-medium shadow-md hover:bg-blue-700"
                            >
                                Back to Editor
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </form>
    );
}