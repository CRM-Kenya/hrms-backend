export const numberToWords = (num: number): string => {
  const units = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
  ];
  const teens = [
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "Ten",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  const thousands = ["", "Thousand", "Million", "Billion"];

  if (num === 0) return "Bahraini Dinar: Zero Dinars";

  const getWords = (n: number): string => {
    let word = "";

    if (n >= 100) {
      word += units[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }

    if (n > 10 && n < 20) {
      word += teens[n - 11] + " ";
    } else {
      if (n >= 10) {
        word += tens[Math.floor(n / 10)] + " ";
        n %= 10;
      }
      if (n > 0) {
        word += units[n] + " ";
      }
    }

    return word.trim();
  };

  let dinarWord = "";
  let thousandIndex = 0;

  const dinars = Math.floor(num);
  const fils = Math.round(Number((num - dinars).toFixed(3)) * 1000);

  let tempDinars = dinars;
  while (tempDinars > 0) {
    const rem = tempDinars % 1000;
    if (rem > 0) {
      dinarWord =
        getWords(rem) + " " + thousands[thousandIndex] + " " + dinarWord;
    }
    tempDinars = Math.floor(tempDinars / 1000);
    thousandIndex++;
  }

  dinarWord = dinarWord.trim() + (dinars === 1 ? " Dinar" : " Dinars");

  let filsWord = "";
  if (fils > 0) {
    filsWord = " and " + getWords(fils) + (fils === 1 ? " Fil" : " Fils");
  }

  return "Bahraini Dinar: " + (dinarWord + filsWord).trim();
};
export const formatAmount = (value: any, decimals = 3, locale = 'en-IN') => {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (isNaN(num)) return '';

  return num.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}