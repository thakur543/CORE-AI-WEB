// Small reviewed examples. User input can select an example but is never executed.
(() => {
  'use strict';
  const examples={
    json:{
      request:/\b(?:parse|decode|read|load|parsing|deserialize)\b.{0,28}\bjson\b|\bjson (?:parse|parsing|decoding)\b/i,
      text:'Parse a JSON string and read its name field. Use valid JSON with double quotes. Handle parsing errors when the input comes from outside your program.',
      Python:`import json

text = '{"name": "Asha", "active": true}'
data = json.loads(text)
print(data["name"])  # Asha`,
      JavaScript:`const text = '{"name": "Asha", "active": true}';
const data = JSON.parse(text);
console.log(data.name); // Asha`
    },
    binary:{
      request:/\bbinary search\b/i,
      text:'Search an ascending list in O(log n) time. Return a zero-based index, or -1 if the target is missing.',
      Python:`def binary_search(values, target):
    lo, hi = 0, len(values)
    while lo < hi:
        mid = lo + (hi - lo) // 2
        if values[mid] < target:
            lo = mid + 1
        elif values[mid] > target:
            hi = mid
        else:
            return mid
    return -1`,
      JavaScript:`function binarySearch(values, target) {
  let lo = 0, hi = values.length;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (values[mid] < target) lo = mid + 1;
    else if (values[mid] > target) hi = mid;
    else return mid;
  }
  return -1;
}`,
      'C++':`#include <vector>
#include <cstddef>

std::ptrdiff_t binarySearch(const std::vector<int>& values, int target) {
    std::size_t lo = 0, hi = values.size();
    while (lo < hi) {
        const auto mid = lo + (hi - lo) / 2;
        if (values[mid] < target) lo = mid + 1;
        else if (values[mid] > target) hi = mid;
        else return static_cast<std::ptrdiff_t>(mid);
    }
    return -1;
}`
    },
    prime:{
      request:/\b(?:prime(?: number)?(?: check| test)?|primality(?: test)?)\b/i,
      text:'Check one integer for primality. A composite number has a divisor no larger than its square root.',
      Python:`def is_prime(n):
    if not isinstance(n, int) or n < 2:
        return False
    d = 2
    while d * d <= n:
        if n % d == 0:
            return False
        d += 1
    return True`,
      JavaScript:`function isPrime(n) {
  if (!Number.isSafeInteger(n) || n < 2) return false;
  for (let d = 2; d <= n / d; d++) {
    if (n % d === 0) return false;
  }
  return true;
}`,
      'C++':`bool isPrime(int n) {
    if (n < 2) return false;
    for (int d = 2; d <= n / d; ++d)
        if (n % d == 0) return false;
    return true;
}`
    },
    bubble:{
      request:/\bbubble sort\b/i,
      text:'Sort a copy in ascending order with bubble sort. The worst case takes O(n²) comparisons.',
      Python:`def bubble_sort(values):
    a = list(values)
    for end in range(len(a) - 1, 0, -1):
        changed = False
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
                changed = True
        if not changed:
            break
    return a`,
      JavaScript:`function bubbleSort(values) {
  const a = [...values];
  for (let end = a.length - 1; end > 0; end--) {
    let changed = false;
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i + 1]) {
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
        changed = true;
      }
    }
    if (!changed) break;
  }
  return a;
}`,
      'C++':`#include <vector>
#include <utility>

std::vector<int> bubbleSort(std::vector<int> a) {
    for (auto end = a.size(); end > 1; --end) {
        bool changed = false;
        for (decltype(end) i = 1; i < end; ++i) {
            if (a[i - 1] > a[i]) {
                std::swap(a[i - 1], a[i]);
                changed = true;
            }
        }
        if (!changed) break;
    }
    return a;
}`
    }
  };
  function solve(raw,previous){
    const q=raw.trim().replace(/[?!.]+$/,'');
    const follow=previous&&/^(?:(?:and|what about|now|same|do it|convert it to|show me) )?(?:in )?(python|py|javascript|js|cpp|c\+\+)(?: instead)?$/i.test(q);
    const lang=/\bc\+\+(?!\w)|\bcpp\b/i.test(q)?'C++':/\b(?:js|javascript)\b/i.test(q)?'JavaScript':/\b(?:py|python)\b/i.test(q)?'Python':'';
    if(!follow && (!lang&&!/\b(?:implement|program|code|coding|function)\b/i.test(q)||
      /\b(?:tree|factor\w*|descending|recursive\w*|recursion|first|last|all|range|between|below|until|up to|without|primes|prime numbers|next|in place|java|typescript|kotlin|rust|go|swift|php|ruby|sql|html|cpu|threads?|why|difference|compare|complexity|debug|fix|tests?)\b|c#|\bc\b(?!\+\+)/i.test(q)))return null;
    const ids=follow?[previous]:Object.keys(examples).filter(k=>examples[k].request.test(q));
    if(ids.length!==1||!Object.hasOwn(examples,ids[0]))return null;
    const key=ids[0],example=examples[key],language=lang||'Python';
    if(!example[language]||key==='json'&&/\b(?:file|files|jsonl|nested|csv|array|stream|request|api|url|response|object to|write to|loop|invalid|exception|error|yaml|xml)\b/i.test(q))return null;
    return {mode:'Local example · '+language,text:example.text,code:example[language],example:key};
  }
  window.CoreCodeExtras=Object.freeze({solve});
})();
