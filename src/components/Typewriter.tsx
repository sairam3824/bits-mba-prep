import { useEffect, useState } from 'react';

const Typewriter = ({ text, delay = 150 }: { text: string; delay?: number }) => {
  const [shown, setShown] = useState('');
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (index < text.length) {
      const t = setTimeout(() => {
        setShown((s) => s + text[index]);
        setIndex((i) => i + 1);
      }, delay);
      return () => clearTimeout(t);
    }
  }, [index, delay, text]);
  return (
    <span>
      {shown}
      <span className="animate-pulse">|</span>
    </span>
  );
};

export default Typewriter;
