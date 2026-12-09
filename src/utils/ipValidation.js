import { useEffect, useState } from 'react';
import api from '../services/api';

const normalizeIp = (val) => String(val || '').trim();

/**
 * Extracts a readable message from DRF / Axios errors, formatting field names cleanly.
 */
export const extractApiErrorMessage = (err, fallback = 'Operation failed.') => {
  if (err?.response) {
    if (err.response.status >= 500) {
      return `Server Error (${err.response.status}). Please check backend logs.`;
    }
    const { data } = err.response;
    if (data && typeof data === 'object') {
      if (Array.isArray(data)) {
        return data
          .map((item) => (typeof item === 'object' ? Object.values(item).flat().join(' ') : String(item)))
          .filter(Boolean)
          .join(' | ') || fallback;
      }
      const parts = Object.entries(data).map(([k, v]) => {
        const cleanVal = Array.isArray(v) ? v.join(' ') : (typeof v === 'object' && v !== null ? JSON.stringify(v) : v);
        if (['message', 'detail', 'non_field_errors'].includes(k)) {
          return String(cleanVal);
        }
        if (k === 'ipAddress') {
          return `IP Protocol: ${cleanVal}`;
        }
        const cleanKey = k.replace(/cameraId/gi, 'Device ID').toUpperCase();
        return `${cleanKey}: ${cleanVal}`;
      });
      return parts.join(' | ') || fallback;
    }
    if (typeof data === 'string') {
      if (data.includes('<html')) {
        return `Server returned an HTML error page (${err.response.status}).`;
      }
      return data;
    }
  }
  if (err?.request) {
    return 'Network Error: No response from server. Check if backend is running.';
  }
  return err?.message || fallback;
};

/**
 * Performs an on-demand duplicate IP check right before form submission.
 */
export const verifyUniqueIpBeforeSubmit = async ({
  ipAddress,
  excludeType,
  excludeId,
  originalIp,
}) => {
  const trimmed = normalizeIp(ipAddress);
  if (!trimmed) {
    return { isDuplicate: false, message: '' };
  }
  if (excludeId && originalIp !== undefined && trimmed.toLowerCase() === normalizeIp(originalIp).toLowerCase()) {
    return { isDuplicate: false, message: '' };
  }
  try {
    const res = await api.get('/cameras/check-ip/', {
      params: {
        ip: trimmed,
        exclude_type: excludeType,
        exclude_id: excludeId || undefined,
      },
    });
    if (res.data?.exists) {
      return {
        isDuplicate: true,
        message: res.data.message || `Duplicate IP Protocol '${trimmed}' is already in use.`,
      };
    }
  } catch (err) {
    // Allow backend POST/PUT validation to handle if check endpoint fails
    console.warn('IP duplicate pre-check failed:', err);
  }
  return { isDuplicate: false, message: '' };
};

/**
 * Debounced hook that checks whether the entered IP Protocol is already in use
 * across any device table and returns inline validation state.
 */
export const useDuplicateIpCheck = ({
  ipAddress,
  excludeType,
  excludeId = null,
  originalIp = undefined,
  enabled = true,
}) => {
  const [state, setState] = useState({
    isDuplicate: false,
    duplicateMessage: '',
    checking: false,
  });

  useEffect(() => {
    const trimmed = normalizeIp(ipAddress);
    if (!enabled || !trimmed) {
      setState({ isDuplicate: false, duplicateMessage: '', checking: false });
      return undefined;
    }
    if (excludeId && originalIp !== undefined && trimmed.toLowerCase() === normalizeIp(originalIp).toLowerCase()) {
      setState({ isDuplicate: false, duplicateMessage: '', checking: false });
      return undefined;
    }

    let active = true;
    setState((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/cameras/check-ip/', {
          params: {
            ip: trimmed,
            exclude_type: excludeType,
            exclude_id: excludeId || undefined,
          },
        });
        if (!active) return;
        if (res.data?.exists) {
          setState({
            isDuplicate: true,
            duplicateMessage: res.data.message || `Duplicate IP Protocol '${trimmed}' is already in use.`,
            checking: false,
          });
        } else {
          setState({ isDuplicate: false, duplicateMessage: '', checking: false });
        }
      } catch (err) {
        if (!active) return;
        setState({ isDuplicate: false, duplicateMessage: '', checking: false });
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ipAddress, excludeType, excludeId, originalIp, enabled]);

  return state;
};
