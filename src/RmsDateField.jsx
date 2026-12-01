import React from 'react';
import RmsDateTimeWheel from './RmsDateTimeWheel.jsx';

// Keep the existing date form state and persistence callbacks in ISO YYYY-MM-DD.
export default function DateInput({value,defaultValue,onChange,onBlur,clearable=false,...props}){
  return <RmsDateTimeWheel {...props} value={value??defaultValue??''} clearable={clearable}
    onChange={next=>{
      if(next===(value??defaultValue??'')) return;
      const event={target:{value:next}};
      (onChange??onBlur)?.(event);
    }}/>;
}
