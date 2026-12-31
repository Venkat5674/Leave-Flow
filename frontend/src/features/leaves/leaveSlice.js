import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import apiClient from '../../services/apiClient';
import { extractErrorMessage } from '../../utils/formatters';

export const fetchLeaveTypes = createAsyncThunk(
  'leaves/fetchLeaveTypes',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/leave-types', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load leave types.'));
    }
  }
);

export const createLeaveType = createAsyncThunk(
  'leaves/createLeaveType',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post('/leave-types', payload);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to create leave type.'));
    }
  }
);

export const updateLeaveType = createAsyncThunk(
  'leaves/updateLeaveType',
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`/leave-types/${id}`, payload);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to update leave type.'));
    }
  }
);

export const fetchMyBalances = createAsyncThunk(
  'leaves/fetchMyBalances',
  async (year, { rejectWithValue }) => {
    try {
      const params = year ? { year } : {};
      const { data } = await apiClient.get('/balances/me', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load leave balances.'));
    }
  }
);

export const fetchEmployeeBalances = createAsyncThunk(
  'leaves/fetchEmployeeBalances',
  async ({ employeeId, year }, { rejectWithValue }) => {
    try {
      const params = year ? { year } : {};
      const { data } = await apiClient.get(`/balances/${employeeId}`, { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load employee balances.'));
    }
  }
);

export const allocateEmployeeBalances = createAsyncThunk(
  'leaves/allocateEmployeeBalances',
  async ({ employeeId, allocations }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`/balances/${employeeId}`, { allocations });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to allocate leave balances.'));
    }
  }
);

export const fetchMyLeaves = createAsyncThunk(
  'leaves/fetchMyLeaves',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/leaves/me', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load leave requests.'));
    }
  }
);

export const fetchTeamLeaves = createAsyncThunk(
  'leaves/fetchTeamLeaves',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/leaves/team', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load team leave requests.'));
    }
  }
);

export const fetchAllLeaves = createAsyncThunk(
  'leaves/fetchAllLeaves',
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get('/leaves', { params });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to load organisation leave requests.'));
    }
  }
);

export const submitLeaveRequest = createAsyncThunk(
  'leaves/submitLeaveRequest',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post('/leaves', payload);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to submit leave request.'));
    }
  }
);

export const approveLeaveRequest = createAsyncThunk(
  'leaves/approveLeaveRequest',
  async ({ id, reviewer_remarks = '' }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`/leaves/${id}/approve`, { reviewer_remarks });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to approve leave request.'));
    }
  }
);

export const rejectLeaveRequest = createAsyncThunk(
  'leaves/rejectLeaveRequest',
  async ({ id, reviewer_remarks }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`/leaves/${id}/reject`, { reviewer_remarks });
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to reject leave request.'));
    }
  }
);

export const cancelLeaveRequest = createAsyncThunk(
  'leaves/cancelLeaveRequest',
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`/leaves/${id}/cancel`);
      return data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err, 'Failed to cancel leave request.'));
    }
  }
);

const emptyPage = { items: [], total: 0, page: 1, limit: 20, pages: 1 };

const leaveSlice = createSlice({
  name: 'leaves',
  initialState: {
    myRequests: { ...emptyPage },
    teamRequests: { ...emptyPage },
    allRequests: { ...emptyPage },
    balances: [],
    selectedEmployeeBalances: [],
    leaveTypes: [],
    loading: false,
    actionLoading: false,
    error: null,
  },
  reducers: {
    clearLeaveError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    const replaceInPage = (page, updated) => {
      if (!page || !Array.isArray(page.items)) return;
      const idx = page.items.findIndex((item) => item.id === updated.id);
      if (idx !== -1) page.items[idx] = updated;
    };

    builder
      // Leave types
      .addCase(fetchLeaveTypes.fulfilled, (state, action) => {
        state.leaveTypes = action.payload;
      })
      .addCase(createLeaveType.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(createLeaveType.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.leaveTypes.push(action.payload);
      })
      .addCase(createLeaveType.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(updateLeaveType.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updateLeaveType.fulfilled, (state, action) => {
        state.actionLoading = false;
        const idx = state.leaveTypes.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) state.leaveTypes[idx] = action.payload;
      })
      .addCase(updateLeaveType.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      // Balances
      .addCase(fetchMyBalances.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyBalances.fulfilled, (state, action) => {
        state.loading = false;
        state.balances = action.payload;
      })
      .addCase(fetchMyBalances.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchEmployeeBalances.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchEmployeeBalances.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedEmployeeBalances = action.payload;
      })
      .addCase(fetchEmployeeBalances.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(allocateEmployeeBalances.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(allocateEmployeeBalances.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.selectedEmployeeBalances = action.payload;
      })
      .addCase(allocateEmployeeBalances.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      // My leaves
      .addCase(fetchMyLeaves.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyLeaves.fulfilled, (state, action) => {
        state.loading = false;
        state.myRequests = action.payload;
      })
      .addCase(fetchMyLeaves.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Team leaves
      .addCase(fetchTeamLeaves.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTeamLeaves.fulfilled, (state, action) => {
        state.loading = false;
        state.teamRequests = action.payload;
      })
      .addCase(fetchTeamLeaves.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // All leaves (HR)
      .addCase(fetchAllLeaves.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllLeaves.fulfilled, (state, action) => {
        state.loading = false;
        state.allRequests = action.payload;
      })
      .addCase(fetchAllLeaves.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Submit / Approve / Reject / Cancel
      .addCase(submitLeaveRequest.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(submitLeaveRequest.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.myRequests.items = [action.payload, ...state.myRequests.items];
        state.myRequests.total += 1;
      })
      .addCase(submitLeaveRequest.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(approveLeaveRequest.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(approveLeaveRequest.fulfilled, (state, action) => {
        state.actionLoading = false;
        replaceInPage(state.teamRequests, action.payload);
        replaceInPage(state.allRequests, action.payload);
      })
      .addCase(approveLeaveRequest.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(rejectLeaveRequest.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(rejectLeaveRequest.fulfilled, (state, action) => {
        state.actionLoading = false;
        replaceInPage(state.teamRequests, action.payload);
        replaceInPage(state.allRequests, action.payload);
      })
      .addCase(rejectLeaveRequest.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(cancelLeaveRequest.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(cancelLeaveRequest.fulfilled, (state, action) => {
        state.actionLoading = false;
        replaceInPage(state.myRequests, action.payload);
      })
      .addCase(cancelLeaveRequest.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearLeaveError } = leaveSlice.actions;

export const selectMyLeaves = (state) => state.leaves.myRequests;
export const selectTeamLeaves = (state) => state.leaves.teamRequests;
export const selectAllLeaves = (state) => state.leaves.allRequests;
export const selectMyBalances = (state) => state.leaves.balances;
export const selectSelectedEmployeeBalances = (state) => state.leaves.selectedEmployeeBalances;
export const selectLeaveTypes = (state) => state.leaves.leaveTypes;
export const selectLeavesLoading = (state) => state.leaves.loading;
export const selectLeaveActionLoading = (state) => state.leaves.actionLoading;
export const selectLeavesError = (state) => state.leaves.error;

export default leaveSlice.reducer;
