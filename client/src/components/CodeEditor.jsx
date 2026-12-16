import React, { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';

const EXT = {
  html: () => [html({ matchClosingTags: true, autoCloseTags: true })],
  htm: () => [html({ matchClosingTags: true })],
  css: () => [css()],
  js: () => [javascript({ jsx: false })],
  mjs: () => [javascript({ jsx: false })],
  json: () => [json()],
  webmanifest: () => [json()],
};

export function extensionsFor(path) {
  const ext = String(path || '').split('.').pop()?.toLowerCase() || '';
  const factory = EXT[ext] || (() => []);
  return factory();
}

export default function CodeEditor({ value, path, onChange }) {
  const extensions = useMemo(() => extensionsFor(path), [path]);
  return (
    <CodeMirror
      value={value}
      height="100%"
      extensions={extensions}
      onChange={(v) => onChange?.(v)}
      theme="dark"
      basicSetup={{
        lineNumbers: true,
        highlightActiveLine: true,
        foldGutter: false,
        autocompletion: false,
        bracketMatching: true,
        closeBrackets: true,
      }}
      style={{ height: '100%' }}
    />
  );
}
