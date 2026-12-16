import { toTsv } from "./copy";

const rows = [
  ["1", "ada", 'say "hi"'],
  ["2", null, "a\tb"],
];
const copyText = (value: string | null) => value;

describe("toTsv", () => {
  it("copies the selected source columns in the selection's order, quoting where needed", () => {
    expect(toTsv(rows, { top: 0, bottom: 1, columns: [2, 0] }, copyText)).toBe(
      '"say ""hi"""\t1\n"a\tb"\t2',
    );
  });

  it("adds a header line of the selected columns' names", () => {
    const header = ["id", "name", "note"];

    expect(toTsv(rows, { top: 1, bottom: 1, columns: [1, 0] }, copyText, header)).toBe(
      "name\tid\n\t2",
    );
  });
});
