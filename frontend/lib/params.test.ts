import { describe, expect, it } from "vitest";

import { isSafePositiveInt, listHref, maxPostId, parseField, parsePage, parseQuery, parseSort } from "./params";

describe("parsePage", () => {
  it.each([
    ["3", 3],
    ["2147483647", 2147483647],
    [undefined, 1],
    ["abc", 1],
    ["0", 1],
    ["-1", 1],
    ["2.5", 1],
    ["03", 1],
    ["2147483648", 1],
    ["99999999999", 1],
  ])("parsePage(%s) = %i", (value, want) => {
    expect(parsePage(value)).toBe(want);
  });

  it("값이 여러 개면 1이다", () => {
    expect(parsePage(["2", "3"])).toBe(1);
  });
});

describe("isSafePositiveInt", () => {
  it.each([
    ["45", true],
    ["9223372036854775807", true],
    ["9223372036854775808", false],
    ["99999999999999999999", false],
    ["abc", false],
    ["1.5", false],
    ["0", false],
  ])("isSafePositiveInt(%s, maxPostId) = %s", (value, want) => {
    expect(isSafePositiveInt(value, maxPostId)).toBe(want);
  });
});

describe("parseField", () => {
  it.each([
    ["all", "all"],
    ["title", "title"],
    ["author", "author"],
    [undefined, "all"],
    ["", "all"],
    ["nickname", "all"],
    ["Title", "all"],
  ])("parseField(%s) = %s", (value, want) => {
    expect(parseField(value)).toBe(want);
  });

  it("값이 여러 개면 all이다", () => {
    expect(parseField(["title", "author"])).toBe("all");
  });
});

describe("parseQuery", () => {
  it.each([
    ["모임", "모임"],
    ["  모임 \n", "모임"],
    ["끈 묶", "끈 묶"],
    [undefined, ""],
    ["", ""],
    ["   ", ""],
    [" \n\t ", ""],
  ])("parseQuery(%j) = %j", (value, want) => {
    expect(parseQuery(value)).toBe(want);
  });

  it("값이 여러 개면 빈 값이다", () => {
    expect(parseQuery(["모임", "후기"])).toBe("");
  });
});

describe("listHref", () => {
  it("검색 중이 아니면 page만 붙는다", () => {
    expect(listHref({ field: "title", q: "" }, 3)).toBe("/?page=3");
  });

  it("검색 중이 아닌 첫 페이지는 /다", () => {
    expect(listHref({ field: "all", q: "" })).toBe("/");
  });

  it("검색 중이면 field, q, page가 붙는다", () => {
    const url = new URL(listHref({ field: "author", q: "푸른고래" }, 2), "http://localhost");
    expect(url.pathname).toBe("/");
    expect([...url.searchParams]).toEqual([
      ["field", "author"],
      ["q", "푸른고래"],
      ["page", "2"],
    ]);
  });

  it("검색 중의 첫 페이지는 같은 검색의 1페이지다", () => {
    const url = new URL(listHref({ field: "title", q: "모임" }), "http://localhost");
    expect(url.pathname).toBe("/");
    expect(parseField(url.searchParams.get("field") ?? undefined)).toBe("title");
    expect(parseQuery(url.searchParams.get("q") ?? undefined)).toBe("모임");
    expect(parsePage(url.searchParams.get("page") ?? undefined)).toBe(1);
  });

  it.each(["a&b", "#1", "100%", "끈 묶", "a+b", "q=x"])("검색어 %j는 인코딩되어 다시 읽으면 같다", (q) => {
    const href = listHref({ field: "all", q }, 4);
    const url = new URL(href, "http://localhost");
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("q")).toEqual([q]);
    expect(url.searchParams.getAll("page")).toEqual(["4"]);
  });
});

describe("parseSort", () => {
  it.each([
    ["latest", "latest"],
    ["views", "views"],
    ["comments", "comments"],
    [undefined, "latest"],
    ["", "latest"],
    ["popular", "latest"],
    ["VIEWS", "latest"],
  ])("parseSort(%j) = %s", (value, want) => {
    expect(parseSort(value)).toBe(want);
  });

  it("값이 여러 개면 latest다", () => {
    expect(parseSort(["views", "comments"])).toBe("latest");
  });
});

describe("listHref의 정렬", () => {
  it("최신순이면 sort가 붙지 않는다", () => {
    expect(listHref({ field: "all", q: "", sort: "latest" })).toBe("/");
    expect(listHref({ field: "title", q: "모임", sort: "latest" }, 2)).toBe(listHref({ field: "title", q: "모임" }, 2));
  });

  it.each(["views", "comments"] as const)("검색하지 않는 %s 정렬 주소는 /?sort=%s다", (sort) => {
    expect(listHref({ field: "all", q: "", sort })).toBe(`/?sort=${sort}`);
  });

  it("검색 상태, 정렬, 페이지가 함께 붙고 다시 읽으면 같다", () => {
    const url = new URL(listHref({ field: "title", q: "a&b 모임", sort: "comments" }, 2), "http://localhost");
    expect(url.pathname).toBe("/");
    const get = (name: string) => url.searchParams.getAll(name);
    expect(get("field")).toEqual(["title"]);
    expect(get("q")).toEqual(["a&b 모임"]);
    expect(get("sort")).toEqual(["comments"]);
    expect(get("page")).toEqual(["2"]);
    expect(parseField(get("field")[0])).toBe("title");
    expect(parseQuery(get("q")[0])).toBe("a&b 모임");
    expect(parseSort(get("sort")[0])).toBe("comments");
    expect(parsePage(get("page")[0])).toBe(2);
  });

  it("page가 없으면 같은 검색과 정렬의 1페이지 주소다", () => {
    const url = new URL(listHref({ field: "author", q: "푸른고래", sort: "views" }), "http://localhost");
    expect(url.searchParams.has("page")).toBe(false);
    expect(url.searchParams.get("sort")).toBe("views");
    expect(url.searchParams.get("q")).toBe("푸른고래");
  });
});
