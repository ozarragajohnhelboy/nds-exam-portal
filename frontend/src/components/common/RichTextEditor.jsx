import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import lowlight from '../../utils/lowlight';
import api from '../../api/axios';
import { useEffect } from 'react';

const MenuBar = ({ editor }) => {
    if (!editor) return null;

    const languages = [
        { label: 'Plain Text', value: 'null' },
        { label: 'JavaScript', value: 'javascript' },
        { label: 'Python', value: 'python' },
        { label: 'Java', value: 'java' },
    ];

    const addImage = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('image', file);
            
            try {
                // Pointing to your new Cloud Run / GCS upload route
                const res = await api.post('/upload/images', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                
                // res.data.url is the Google Cloud Storage public link
                editor.chain().focus().setImage({ src: res.data.url }).run();
            } catch (err) {
                console.error("Upload failed", err);
                alert("Image upload failed. Please try again.");
            }
        };
        input.click();
    };

    return (
        <div className="border-b border-gray-200 p-2 flex gap-2 items-center flex-wrap bg-gray-50 rounded-t-lg">
            <button 
                type="button"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={`p-1 px-2 rounded text-sm font-bold ${editor.isActive('bold') ? 'bg-blue-600 text-white' : 'hover:bg-gray-200'}`}
            >
                B
            </button>
            <button 
                type="button"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`p-1 px-2 rounded text-sm italic ${editor.isActive('italic') ? 'bg-blue-600 text-white' : 'hover:bg-gray-200'}`}
            >
                I
            </button>
            <button 
                type="button"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={`p-1 px-2 rounded text-sm ${editor.isActive('bulletList') ? 'bg-blue-600 text-white' : 'hover:bg-gray-200'}`}
            >
                • List
            </button>

            <button 
                type="button"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                className={`p-1 px-2 rounded font-mono text-sm border ${
                    editor.isActive('codeBlock') ? 'bg-blue-600 text-white border-blue-600' : 'bg-white hover:bg-gray-100 border-gray-300'
                }`}
            >
                {"</>"}
            </button>

            {editor.isActive('codeBlock') && (
                <select 
                    className="text-xs p-1 border border-gray-300 rounded bg-white focus:ring-1 focus:ring-blue-500 outline-none"
                    value={editor.getAttributes('codeBlock').language || 'null'}
                    onChange={(e) => editor.chain().focus().updateAttributes('codeBlock', { language: e.target.value }).run()}
                >
                    {languages.map(lang => (
                        <option key={lang.value} value={lang.value}>
                            {lang.label}
                        </option>
                    ))}
                </select>
            )}

            <button type="button" onClick={addImage} className="p-1 px-2 rounded hover:bg-gray-200 text-sm" title="Add Image">
                🖼️ Image
            </button>
        </div>
    );
};

export default function RichTextEditor({ value, onChange }) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                codeBlock: false, // Handled by Lowlight
            }),
            CodeBlockLowlight.configure({
                lowlight,
            }),
            Image.configure({
                HTMLAttributes: {
                    class: 'rounded-lg border border-gray-200 max-w-full h-auto my-4',
                },
            }),
            Link.configure({
                openOnClick: false,
                HTMLAttributes: {
                    class: 'text-blue-600 underline cursor-pointer',
                },
            }),
        ],
        content: value,
        onUpdate: ({ editor }) => {
            onChange(editor.getHTML());
        },
        editorProps: {
            attributes: {
                class: 'prose prose-blue prose-sm sm:prose max-w-none focus:outline-none min-h-[250px] p-4',
            },
        },
    });

    // CRITICAL: Update editor content if "value" changes externally (e.g. form reset or initialData load)
    useEffect(() => {
        if (editor && value !== editor.getHTML()) {
            editor.commands.setContent(value);
        }
    }, [value, editor]);

    return (
        <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-blue-500 bg-white">
            <MenuBar editor={editor} />
            <EditorContent editor={editor} />
        </div>
    );
}