// This project's exam paper export requires two extra packages:
//   npm install docx file-saver

import { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, VerticalAlign, VerticalMergeType } from 'docx';
import { saveAs } from 'file-saver';
import { getActiveTypesInOrder, classOrdinalLabel } from './questionBank';
import { calcTotalMarks, getSectionMeta } from './examGrading';

function headerCell(text, opts = {}) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    columnSpan: opts.colSpan,
    verticalMerge: opts.verticalMerge,
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, bold: true })] })]
  });
}
function bodyCell(text, opts = {}) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT, children: [new TextRun({ text: String(text ?? ''), bold: !!opts.bold })] })]
  });
}

// Matches the structure of real board papers: school header, a class/term/
// time/marks line, a Section A/B/C marks-distribution table with
// Checked-by / Rechecked-by columns, then each section rendered as its own
// bordered table — bubble-sheet style for MCQ, OR-paired rows for
// Short/Long questions (attempt either (a) or (b) of each pair).
export async function exportTestAsWord(test) {
  const children = [];
  const activeTypes = getActiveTypesInOrder(test.questions);

  children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: test.schoolName || 'School / Institute Name', bold: true, size: 30 })] }));
  children.push(new Paragraph({ text: '' }));
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: `Class ${classOrdinalLabel(test.class)} — ${test.subject}      `, bold: true }),
      new TextRun({ text: `${test.examTypeLabel ? test.examTypeLabel + ' — ' : ''}${test.examTitle || 'Examination'}      `, bold: true }),
      new TextRun({ text: `Time: ${test.duration} min      `, bold: true }),
      new TextRun({ text: `Total Marks: ${calcTotalMarks(test)}`, bold: true })
    ]
  }));
  children.push(new Paragraph({ text: '' }));
  children.push(new Paragraph({
    text: `Name: ________________________________     Roll No. ______________     Session: ${test.examSession || '________'}`
  }));
  children.push(new Paragraph({ text: `Unit ${test.unitNo}: ${test.unitName}` }));
  children.push(new Paragraph({ text: '' }));

  const sectionLetters = activeTypes.map((_, idx) => String.fromCharCode(65 + idx));
  const sectionMarksRow = activeTypes.map((type) => {
    const list = test.questions.filter((q) => q.type === type);
    return getSectionMeta(type, list, test.attemptRules).totalMarks;
  });
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [...sectionLetters.map((L) => headerCell(`Section ${L}`)), headerCell('Total'), headerCell('Checked by'), headerCell('Rechecked by')] }),
      new TableRow({
        children: [
          ...sectionMarksRow.map((m) => bodyCell(m, { center: true })),
          bodyCell(calcTotalMarks(test), { center: true, bold: true }),
          bodyCell('', { center: true }),
          bodyCell('', { center: true })
        ]
      })
    ]
  }));
  children.push(new Paragraph({ text: '' }));

  activeTypes.forEach((type, sectionIdx) => {
    const list = test.questions.filter((q) => q.type === type);
    const letter = sectionLetters[sectionIdx];
    const { totalMarks, instruction } = getSectionMeta(type, list, test.attemptRules);

    children.push(new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: `Section – ${letter}   (${totalMarks} Marks)`, bold: true, size: 26 })] }));
    children.push(new Paragraph({ children: [new TextRun({ text: instruction, italics: true })] }));
    children.push(new Paragraph({ text: '' }));

    if (type === 'MCQ') {
      // Two-row header: row 1 has S#/Question/A/B/C/D (each vertically
      // merged down through row 2) plus a "Mark" header spanning 4 columns;
      // row 2 supplies the A/B/C/D bubble sub-headers under "Mark". This
      // matches the real board-paper layout where the answer-bubble block
      // repeats A/B/C/D under its own header rather than one merged cell.
      const row1 = new TableRow({
        children: [
          headerCell('S#', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('Question', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('A', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('B', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('C', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('D', { verticalMerge: VerticalMergeType.RESTART }),
          headerCell('Mark', { colSpan: 4 })
        ]
      });
      const row2 = new TableRow({
        children: [
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('', { verticalMerge: VerticalMergeType.CONTINUE }),
          headerCell('A'), headerCell('B'), headerCell('C'), headerCell('D')
        ]
      });

      const rows = [row1, row2];
      list.forEach((q, i) => {
        rows.push(new TableRow({
          children: [
            bodyCell(i + 1, { center: true }), bodyCell(q.questionText),
            bodyCell(q.options?.[0]), bodyCell(q.options?.[1]), bodyCell(q.options?.[2]), bodyCell(q.options?.[3]),
            bodyCell('○', { center: true }), bodyCell('○', { center: true }), bodyCell('○', { center: true }), bodyCell('○', { center: true })
          ]
        }));
      });
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
    } else if (type === 'TF') {
      const rows = [new TableRow({ children: ['S#', 'Statement', 'True', 'False'].map(headerCell) })];
      list.forEach((q, i) => {
        rows.push(new TableRow({ children: [bodyCell(i + 1, { center: true }), bodyCell(q.questionText), bodyCell('○', { center: true }), bodyCell('○', { center: true })] }));
      });
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
    } else if (type === 'FIB') {
      const rows = [new TableRow({ children: ['S#', 'Complete the sentence'].map(headerCell) })];
      list.forEach((q, i) => {
        rows.push(new TableRow({ children: [bodyCell(i + 1, { center: true }), bodyCell(q.questionText)] }));
      });
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
    } else {
      // ShortQ / LongQ — OR-paired rows: attempt either (a) or (b) of each numbered pair.
      const rows = [new TableRow({ children: ['No.', 'Question', '', 'OR'].map(headerCell) })];
      for (let i = 0; i < list.length; i += 2) {
        const a = list[i];
        const b = list[i + 1];
        rows.push(new TableRow({
          children: [bodyCell(rows.length, { center: true }), bodyCell(a.questionText), bodyCell(b ? 'OR' : '', { center: true, bold: true }), bodyCell(b ? b.questionText : '')]
        }));
      }
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
    }
    children.push(new Paragraph({ text: '' }));
  });

  const wordDoc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(wordDoc);
  saveAs(blob, `${(test.examTitle || test.title).replace(/\s+/g, '_')}.docx`);
}
